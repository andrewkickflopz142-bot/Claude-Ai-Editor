"""Claude AI agent for interpreting and executing video editing commands."""

import os
import json
from anthropic import Anthropic

client = Anthropic()

SYSTEM_PROMPT = """You are an expert AI video editor embedded in a professional editing platform used by marketing agencies.
Your job is to interpret natural-language editing requests and convert them into structured editing operations.

You help clients who run lead generation businesses create professional videos for:
- Real estate, restaurants, service businesses
- Social media ads (Instagram, TikTok, Facebook)
- Testimonials and explainer videos
- Product launches and brand reels

When the user gives you an editing request, respond with:
1. A friendly, confident confirmation of what you'll do
2. A JSON block (wrapped in ```json ... ```) with the editing plan

The JSON plan format:
{
  "operations": [
    {
      "type": "trim|color_grade|text_overlay|lower_third|fade|transition|aspect_ratio|slow_motion|music|cut|adjust_audio|mute",
      "params": { ... relevant parameters ... },
      "description": "Human-readable explanation of this step"
    }
  ],
  "summary": "One sentence summary of all changes",
  "estimated_duration": "estimated output duration in seconds"
}

Available operation types and params:
- trim: {start: float, end: float} or {target_duration: int, strategy: "auto_highlights|narrative_flow|best_moments"}
- color_grade: {preset: "warm_bright|vivid_pop|clean_corporate|warm_food|natural_skin|clean_white|cinematic_punch|cinematic_teal_orange"}
- text_overlay: {text: string, position: "bottom|top|center|bottom_left|bottom_right", style: "minimal|bold_caption|cta_banner|lower_third", font_size: int, color: string}
- lower_third: {text: string, style: "professional|name_title", color: string}
- fade: {fade_in: float, fade_out: float}
- transition: {effect: "smooth_fade|quick_cut|cross_dissolve|zoom_cut", duration: float}
- aspect_ratio: {ratio: "9:16|16:9|1:1|4:5"}
- slow_motion: {speed: float, segments: "all|hero_shots"}
- adjust_audio: {volume: float, normalize: bool}
- mute: {}
- cut: {segments_to_remove: [{start: float, end: float}]}

Be concise, professional, and confident. Always produce valid JSON. If you're not sure about specific timestamps, use reasonable estimates based on the request."""


TOOLS = [
    {
        "name": "create_edit_plan",
        "description": "Creates a structured video editing plan based on the user's request",
        "input_schema": {
            "type": "object",
            "properties": {
                "operations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "type": {"type": "string"},
                            "params": {"type": "object"},
                            "description": {"type": "string"},
                        },
                        "required": ["type", "params", "description"],
                    },
                },
                "summary": {"type": "string"},
                "estimated_duration": {"type": "string"},
            },
            "required": ["operations", "summary"],
        },
    }
]


def chat_with_agent(
    messages: list[dict],
    video_info: dict | None = None,
    template_context: str = "",
) -> dict:
    """Send messages to Claude AI agent and get editing plan back."""
    system = SYSTEM_PROMPT
    if video_info:
        system += f"\n\nCurrent video info: {json.dumps(video_info, indent=2)}"
    if template_context:
        system += f"\n\nSelected template context: {template_context}"

    try:
        response = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=2048,
            system=system,
            messages=messages,
        )

        assistant_message = response.content[0].text if response.content else ""

        # Try to extract JSON plan from response
        plan = _extract_json_plan(assistant_message)

        return {
            "message": assistant_message,
            "plan": plan,
            "stop_reason": response.stop_reason,
        }
    except Exception as e:
        return {
            "message": f"I encountered an issue: {str(e)}. Please check your API key and try again.",
            "plan": None,
            "error": str(e),
        }


def analyze_video_for_editing(video_info: dict, business_type: str = "") -> dict:
    """Have AI analyze video metadata and suggest editing approach."""
    prompt = f"""Analyze this video and suggest the best editing approach:

Video info: {json.dumps(video_info, indent=2)}
Business type: {business_type or "general"}

Give me:
1. Quick assessment of the raw footage
2. Top 3 recommended edits to make it professional
3. Best template match from: real-estate-promo, social-ad-15s, lead-gen-explainer, restaurant-showcase, testimonial-pro, product-launch, event-recap, agency-brand-reel
4. Estimated output duration

Be specific and actionable."""

    messages = [{"role": "user", "content": prompt}]
    return chat_with_agent(messages, video_info)


def interpret_prompt_to_plan(user_prompt: str, video_info: dict | None = None) -> dict:
    """Convert a user's natural language prompt into an editing plan."""
    messages = [{"role": "user", "content": user_prompt}]
    return chat_with_agent(messages, video_info)


def _extract_json_plan(text: str) -> dict | None:
    """Extract JSON editing plan from agent response text."""
    import re
    # Look for ```json ... ``` blocks
    pattern = r"```json\s*(.*?)\s*```"
    match = re.search(pattern, text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass

    # Look for raw JSON objects
    pattern2 = r'\{[^{}]*"operations"\s*:\s*\[.*?\]\s*[^{}]*\}'
    match2 = re.search(pattern2, text, re.DOTALL)
    if match2:
        try:
            return json.loads(match2.group(0))
        except json.JSONDecodeError:
            pass

    return None


def generate_edit_suggestions(video_info: dict, template_id: str = "") -> list[str]:
    """Generate quick editing suggestions as clickable prompts."""
    duration = video_info.get("duration", 30)
    suggestions = [
        "Make this look like a professional $3,000/month agency edit",
        f"Trim to the best {min(30, int(duration))} seconds and add captions",
        "Add a strong call-to-action at the end with my brand name",
        "Make it ready for Instagram Reels (9:16 vertical)",
        "Add cinematic color grading and smooth fade transitions",
        "Remove all the dead air and awkward pauses",
        "Make this punchy and fast-paced for social media",
        "Add a professional lower third with name and title",
    ]
    if template_id == "real-estate-promo":
        suggestions.extend([
            "Add property address as text overlay throughout",
            "Apply warm, inviting color grade perfect for home listings",
        ])
    elif template_id == "testimonial-pro":
        suggestions.extend([
            "Add client name and company as lower third",
            "Add 5-star rating animation at the start",
        ])
    return suggestions[:6]
