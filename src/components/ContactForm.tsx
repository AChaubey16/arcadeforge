"use client";

import React, { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General Feedback");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div
        className="rounded-2xl border p-8 text-center"
        style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
      >
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h3 className="font-display mt-3 text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          Message Queued
        </h3>
        <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
          Thanks{name ? `, ${name}` : ""}! Your {topic.toLowerCase()} inquiry has been recorded locally for preview. For immediate assistance in production, email{" "}
          <span className="font-semibold text-cyan-400">support@arcadeforge.pages.dev</span>.
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setName("");
            setEmail("");
            setMessage("");
          }}
          className="mt-5 rounded-xl border px-4 py-2 text-xs font-semibold"
          style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
        >
          Send Another Message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            Your Name
          </label>
          <input
            id="contact-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="h-11 w-full rounded-xl border px-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
            style={{
              backgroundColor: "var(--bg-surface-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            Email Address *
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-11 w-full rounded-xl border px-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
            style={{
              backgroundColor: "var(--bg-surface-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-topic" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
          Inquiry Topic
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="h-11 w-full rounded-xl border px-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          style={{
            backgroundColor: "var(--bg-surface-elevated)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          <option>General Feedback</option>
          <option>Bug Report / Performance</option>
          <option>New Game Suggestion</option>
          <option>Advertising &amp; Partnerships</option>
          <option>DMCA / Copyright Notice</option>
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
          Message *
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us which game you were playing, what device or browser you use, or how we can help..."
          className="w-full rounded-xl border p-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          style={{
            backgroundColor: "var(--bg-surface-elevated)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
      </div>

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white transition hover:brightness-110"
        style={{ background: "linear-gradient(135deg, var(--accent-indigo), var(--accent-cyan))" }}
      >
        <Send className="h-4 w-4" />
        Send Message
      </button>
    </form>
  );
}
