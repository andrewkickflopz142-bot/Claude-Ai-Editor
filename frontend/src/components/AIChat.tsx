import React, { useState, useRef, useEffect } from "react";
import { sendChat, applyOperations } from "../api";
import { ChatMessage, EditPlan, UploadedVideo } from "../types";

interface Props {
  video: UploadedVideo | null;
  selectedTemplateId: string | null;
  onJobStarted: (jobId: string) => void;
}

const QUICK_PROMPTS = [
  "Make this look like a $3,000/month agency edit",
  "Trim to the best 30 seconds and add captions",
  "Make it ready for Instagram Reels (9:16 vertical)",
  "Add cinematic color grading and smooth fades",
  "Remove dead air and awkward pauses",
  "Add a strong call-to-action at the end",
  "Make this punchy and fast-paced for social media",
  "Apply a professional lower third with my name",
];

export default function AIChat({ video, selectedTemplateId, onJobStarted }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Hey! I'm your AI video editor. Drop a video, tell me what you need, and I'll handle the editing. You can describe the vibe, the platform, or say something like \"make this look like a $3k agency edit\" — I've got you.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [applyingPlan, setApplyingPlan] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (text?: string) => {
    const content = text || input.trim();
    if (!content || loading) return;
    setInput("");

    const userMsg: ChatMessage = { role: "user", content };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setLoading(true);

    try {
      const apiMessages = updated.map((m) => ({ role: m.role, content: m.content }));
      const result = await sendChat(apiMessages, video?.video_id, selectedTemplateId || undefined);

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: result.message,
        plan: result.plan,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Connection error. Make sure the backend API is running on port 8000.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const applyPlan = async (plan: EditPlan) => {
    if (!video) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Please upload a video first, then I can apply this plan." },
      ]);
      return;
    }
    setApplyingPlan(plan.summary);
    try {
      const result = await applyOperations(video.video_id, plan.operations);
      onJobStarted(result.job_id);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `✅ Edit job started! Processing your video now. I'll let you know when it's ready to download. Job ID: ${result.job_id}`,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Failed to start the edit job. Make sure FFmpeg is installed on the server." },
      ]);
    } finally {
      setApplyingPlan(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="bg-gray-800 px-4 py-3 flex items-center gap-3 border-b border-gray-700">
        <div className="w-8 h-8 bg-violet-600 rounded-full flex items-center justify-center text-sm">🤖</div>
        <div>
          <div className="text-white font-semibold text-sm">AI Video Editor</div>
          <div className="text-green-400 text-xs flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block"></span>
            Claude Sonnet — Online
          </div>
        </div>
        {video && (
          <div className="ml-auto text-xs text-gray-400">
            Working on: <span className="text-violet-400">{video.filename}</span>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] ${
                msg.role === "user"
                  ? "bg-violet-600 text-white rounded-2xl rounded-tr-sm"
                  : "bg-gray-800 text-gray-100 rounded-2xl rounded-tl-sm"
              } px-4 py-3`}
            >
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>

              {msg.plan && (
                <div className="mt-3 border-t border-gray-600/50 pt-3">
                  <div className="text-xs text-violet-400 font-semibold mb-2">📋 Editing Plan</div>
                  <div className="space-y-1 mb-3">
                    {msg.plan.operations.map((op, j) => (
                      <div key={j} className="text-xs text-gray-300 flex items-start gap-2">
                        <span className="text-violet-400 mt-0.5">→</span>
                        <span>{op.description}</span>
                      </div>
                    ))}
                  </div>
                  {msg.plan.estimated_duration && (
                    <div className="text-xs text-gray-500 mb-2">
                      ⏱ Est. output: {msg.plan.estimated_duration}
                    </div>
                  )}
                  <button
                    onClick={() => applyPlan(msg.plan!)}
                    disabled={!!applyingPlan || !video}
                    className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white text-xs font-semibold py-2 rounded-lg transition-colors"
                  >
                    {applyingPlan === msg.plan.summary ? "⚙️ Applying..." : "⚡ Apply This Plan"}
                  </button>
                  {!video && (
                    <p className="text-xs text-gray-500 text-center mt-1">Upload a video to apply</p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
              <span className="text-gray-400 text-sm">Thinking...</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2 flex gap-2 overflow-x-auto border-t border-gray-700/50">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => send(p)}
            disabled={loading}
            className="flex-shrink-0 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 text-xs rounded-full transition-colors whitespace-nowrap"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-700 flex gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
          placeholder={video ? "Tell me how to edit your video..." : "Upload a video first, then describe your edit..."}
          className="flex-1 bg-gray-700 border border-gray-600 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-400 focus:outline-none focus:border-violet-500"
        />
        <button
          onClick={() => send()}
          disabled={loading || !input.trim()}
          className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}
