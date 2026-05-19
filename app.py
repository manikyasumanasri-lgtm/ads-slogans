from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import requests
import json
import os

app = Flask(__name__)
CORS(app)

# Groq API configuration (Free tier available at console.groq.com)
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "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")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL = "llama-3.3-70b-versatile"

PLATFORM_SPECS = {
    "google": {
        "name": "Google Ads",
        "headline_limit": 30,
        "description_limit": 90,
        "headlines_count": 3,
        "descriptions_count": 2,
        "format_note": "Search ad format with short punchy headlines"
    },
    "instagram": {
        "name": "Instagram Ads",
        "caption_limit": 2200,
        "hashtag_limit": 30,
        "format_note": "Visual-first, lifestyle-oriented, emoji-friendly"
    },
    "facebook": {
        "name": "Facebook Ads",
        "primary_text_limit": 125,
        "headline_limit": 40,
        "description_limit": 30,
        "format_note": "Community-driven, informative, call-to-action focused"
    }
}

TONE_DESCRIPTORS = {
    "professional": "formal, authoritative, trustworthy, business-oriented",
    "playful": "fun, energetic, youthful, casual, emoji-friendly",
    "luxury": "sophisticated, premium, exclusive, refined, aspirational",
    "urgent": "time-sensitive, action-driving, FOMO-inducing, bold",
    "emotional": "heartfelt, empathetic, story-driven, connection-focused",
    "minimalist": "clean, concise, straightforward, no-fluff"
}


def call_groq(prompt: str, system_prompt: str = "") -> str:
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": GROQ_MODEL,
        "messages": messages,
        "temperature": 0.85,
        "max_tokens": 3000
    }

    response = requests.post(GROQ_API_URL, headers=headers, json=payload, timeout=60)
    response.raise_for_status()
    data = response.json()
    return data["choices"][0]["message"]["content"]


def clean_json(text):
    """Strip markdown fences if model wraps response in ```json ... ```"""
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return text.strip()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/generate", methods=["POST"])
def generate_ad_copy():
    data = request.get_json()
    product_name = data.get("product_name", "").strip()
    product_description = data.get("product_description", "").strip()
    target_audience = data.get("target_audience", "").strip()
    unique_selling_points = data.get("unique_selling_points", "").strip()
    platforms = data.get("platforms", ["google", "instagram", "facebook"])
    tone = data.get("tone", "professional")
    variations = int(data.get("variations", 3))

    if not product_name or not product_description:
        return jsonify({"error": "Product name and description are required"}), 400

    tone_desc = TONE_DESCRIPTORS.get(tone, tone)
    system_prompt = """You are an elite growth marketing copywriter with 15+ years of experience creating 
high-converting ad campaigns for Fortune 500 companies and viral startups. 
You specialize in platform-specific ad copy that drives clicks, conversions, and brand recall.
Always respond with valid JSON only. No markdown, no explanation, no code fences, just the raw JSON object."""

    results = {}

    # Generate slogans
    slogan_prompt = f"""Generate exactly {variations} powerful marketing slogans for this product.

Product: {product_name}
Description: {product_description}
Target Audience: {target_audience or 'General consumers'}
USPs: {unique_selling_points or 'Quality and value'}
Tone: {tone_desc}

Return only this JSON with exactly {variations} slogans:
{{"slogans": ["slogan1", "slogan2", "slogan3"]}}"""

    try:
        slogan_response = call_groq(slogan_prompt, system_prompt)
        slogan_data = json.loads(clean_json(slogan_response))
        results["slogans"] = slogan_data.get("slogans", [])
    except Exception as e:
        results["slogans"] = [f"Error generating slogans: {str(e)}"]

    # Generate platform-specific ad copies
    for platform in platforms:

        if platform == "google":
            platform_prompt = f"""Generate exactly {variations} Google Search Ad variations.

Product: {product_name}
Description: {product_description}
Target Audience: {target_audience or 'General consumers'}
USPs: {unique_selling_points or 'Quality and value'}
Tone: {tone_desc}

Requirements:
- Each headline: max 30 characters
- Each description: max 90 characters
- 3 headlines + 2 descriptions per variation
- Include clear CTA in descriptions
- Generate exactly {variations} variations

Return only this JSON:
{{
  "variations": [
    {{
      "id": 1,
      "headlines": ["H1 max 30 chars", "H2 max 30 chars", "H3 max 30 chars"],
      "descriptions": ["Desc1 max 90 chars with CTA", "Desc2 max 90 chars"],
      "display_url": "example.com/product"
    }}
  ]
}}"""

        elif platform == "instagram":
            platform_prompt = f"""Generate exactly {variations} Instagram Ad caption variations.

Product: {product_name}
Description: {product_description}
Target Audience: {target_audience or 'General consumers'}
USPs: {unique_selling_points or 'Quality and value'}
Tone: {tone_desc}

Requirements:
- Engaging caption (aim for 150-300 chars)
- Include relevant emojis
- Strong hook in first line
- 10-15 relevant hashtags
- Clear CTA
- Generate exactly {variations} variations

Return only this JSON:
{{
  "variations": [
    {{
      "id": 1,
      "caption": "Full caption with emojis and hook",
      "hashtags": ["#tag1", "#tag2"],
      "cta": "Shop Now",
      "hook": "First line hook text"
    }}
  ]
}}"""

        elif platform == "facebook":
            platform_prompt = f"""Generate exactly {variations} Facebook Ad copy variations.

Product: {product_name}
Description: {product_description}
Target Audience: {target_audience or 'General consumers'}
USPs: {unique_selling_points or 'Quality and value'}
Tone: {tone_desc}

Requirements:
- Primary text: max 125 characters
- Headline: max 40 characters
- Link description: max 30 characters
- Include social proof angle
- Strong CTA button text
- Generate exactly {variations} variations

Return only this JSON:
{{
  "variations": [
    {{
      "id": 1,
      "primary_text": "Max 125 char primary text",
      "headline": "Max 40 char headline",
      "link_description": "Max 30 chars",
      "cta_button": "Shop Now",
      "social_proof": "Social proof angle"
    }}
  ]
}}"""

        try:
            platform_response = call_groq(platform_prompt, system_prompt)
            platform_data = json.loads(clean_json(platform_response))
            results[platform] = platform_data.get("variations", [])
        except Exception as e:
            results[platform] = [{"error": str(e)}]

    # Generate performance tips
    tips_prompt = f"""Give 4 specific, actionable A/B testing tips for this ad campaign.

Product: {product_name}
Platforms: {', '.join(platforms)}
Tone: {tone_desc}

Return only this JSON:
{{"tips": ["tip1", "tip2", "tip3", "tip4"]}}"""

    try:
        tips_response = call_groq(tips_prompt, system_prompt)
        tips_data = json.loads(clean_json(tips_response))
        results["performance_tips"] = tips_data.get("tips", [])
    except Exception:
        results["performance_tips"] = []

    return jsonify({
        "success": True,
        "product": product_name,
        "tone": tone,
        "results": results
    })


@app.route("/api/refine", methods=["POST"])
def refine_copy():
    data = request.get_json()
    original_copy = data.get("original_copy", "")
    feedback = data.get("feedback", "")
    platform = data.get("platform", "general")
    tone = data.get("tone", "professional")

    if not original_copy or not feedback:
        return jsonify({"error": "Original copy and feedback are required"}), 400

    system_prompt = """You are an elite marketing copywriter. Refine ad copy based on feedback.
Return only valid JSON. No markdown, no code fences."""

    prompt = f"""Refine this ad copy based on the feedback provided.

Platform: {platform}
Original Copy: {original_copy}
Feedback: {feedback}
Tone: {TONE_DESCRIPTORS.get(tone, tone)}

Return only this JSON:
{{"refined_copy": "improved version here", "changes_made": ["change1", "change2"]}}"""

    try:
        response = call_groq(prompt, system_prompt)
        result = json.loads(clean_json(response))
        return jsonify({"success": True, "result": result})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)