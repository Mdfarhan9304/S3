"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

const STATUS_STYLES = {
  healthy: "bg-emerald-100 text-emerald-700",
  looping: "bg-amber-100 text-amber-700",
  drifting: "bg-orange-100 text-orange-700",
  failing: "bg-red-100 text-red-700",
};

const ACTION_COLORS = {
  read_file: "text-blue-600",
  write_file: "text-purple-600",
  run_command: "text-cyan-600",
  llm_call: "text-pink-600",
};

const DETECTION_STYLES = {
  loop: { bg: "bg-amber-50 border-amber-300", icon: "🔄", color: "text-amber-700" },
  drift: { bg: "bg-orange-50 border-orange-300", icon: "↗️", color: "text-orange-700" },
  failure: { bg: "bg-red-50 border-red-300", icon: "⚠️", color: "text-red-700" },
};

export default function SessionDetail({ params }) {
  const { id } = use(params);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedEvents, setExpandedEvents] = useState({});

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch(`${API_URL}/api/sessions/${id}`);
        if (res.ok) setData(await res.json());
      } catch (err) {
        console.error("Failed to fetch:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, [id]);

  if (loading) return <div className="text-center py-20 text-gray-400">Loading...</div>;
  if (!data) return (
    <div className="text-center py-20">
      <p className="text-gray-500 mb-4">Session not found</p>
      <Link href="/" className="text-indigo-600 hover:underline">← Back</Link>
    </div>
  );

  const { session, events, detections } = data;
  const toggleEvent = (id) => setExpandedEvents((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      {/* Header */}
      <Link href="/" className="text-indigo-600 hover:underline text-sm mb-4 inline-block">
        ← Back to dashboard
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">
            <code>{session.session_id}</code>
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {session.total_steps} steps · Started {new Date(session.first_seen).toLocaleString()}
          </p>
        </div>
        <span className={`px-4 py-2 rounded-full text-sm font-semibold ${STATUS_STYLES[session.status]}`}>
          {session.status}
        </span>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold">{session.total_steps}</div>
          <div className="text-xs text-gray-500 mt-1">Total Steps</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-emerald-600">{session.success_count}</div>
          <div className="text-xs text-gray-500 mt-1">Successes</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className={`text-2xl font-bold ${session.failure_count > 0 ? "text-red-500" : "text-gray-300"}`}>
            {session.failure_count}
          </div>
          <div className="text-xs text-gray-500 mt-1">Failures</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className={`text-2xl font-bold ${
            session.success_rate >= 80 ? "text-emerald-600" : session.success_rate >= 50 ? "text-amber-600" : "text-red-500"
          }`}>
            {session.success_rate}%
          </div>
          <div className="text-xs text-gray-500 mt-1">Success Rate</div>
        </div>
      </div>

      {/* Action Distribution */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
        <h3 className="text-sm font-semibold text-gray-500 mb-3">Action Distribution</h3>
        <div className="flex gap-4 flex-wrap">
          {Object.entries(session.action_distribution).map(([action, count]) => {
            const pct = ((count / session.total_steps) * 100).toFixed(0);
            return (
              <div key={action} className="flex items-center gap-2">
                <span className={`font-semibold ${ACTION_COLORS[action] || "text-gray-600"}`}>
                  {count}
                </span>
                <span className="text-sm text-gray-500">{action.replace("_", " ")} ({pct}%)</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detections */}
      {detections.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-3">
            🚨 Detected Issues ({detections.length})
          </h3>
          <div className="space-y-3">
            {detections.map((d, i) => {
              const style = DETECTION_STYLES[d.type] || DETECTION_STYLES.failure;
              return (
                <div key={i} className={`rounded-xl  p-4 ${style.bg}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-semibold ${style.color}`}>
                      {style.icon} {d.title}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      d.severity === "critical" ? "bg-red-200 text-red-800" :
                      d.severity === "high" ? "bg-orange-200 text-orange-800" :
                      "bg-yellow-200 text-yellow-800"
                    }`}>
                      {d.severity}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">{d.description}</p>
                  {d.affected_steps?.length > 0 && (
                    <div className="mt-2 flex gap-1 flex-wrap">
                      <span className="text-xs text-gray-500">Steps:</span>
                      {d.affected_steps.slice(0, 12).map((s, j) => (
                        <span key={j} className="text-xs bg-white/60 px-1.5 py-0.5 rounded text-gray-600">
                          {s}
                        </span>
                      ))}
                      {d.affected_steps.length > 12 && (
                        <span className="text-xs text-gray-500">+{d.affected_steps.length - 12} more</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Event Timeline */}
      <h3 className="text-lg font-semibold mb-3">📋 Event Timeline ({events.length})</h3>
      <div className="space-y-2">
        {events.map((event) => {
          const isExpanded = expandedEvents[event.id];
          const isFailed = event.status === "failure";

          return (
            <div
              key={event.id}
              className={`bg-white rounded-xl border p-4 cursor-pointer transition-colors ${
                isFailed ? "border-red-200 bg-red-50/30" : "border-gray-200 hover:border-gray-300"
              }`}
              onClick={() => toggleEvent(event.id)}
            >
              {/* Event header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-xs bg-gray-100 px-2 py-1 rounded font-mono font-medium text-gray-500">
                    #{event.step}
                  </span>
                  <span className={`text-sm font-semibold ${ACTION_COLORS[event.action] || "text-gray-600"}`}>
                    {event.action.replace("_", " ")}
                  </span>
                  {event.file && (
                    <code className="text-xs text-gray-400">{event.file}</code>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${isFailed ? "bg-red-500" : "bg-emerald-500"}`} />
                  <span className="text-gray-400 text-xs">{isExpanded ? "▾" : "▸"}</span>
                </div>
              </div>

              {/* Input preview */}
              <p className="text-sm text-gray-500 mt-1 truncate">
                {event.input?.substring(0, 100)}
              </p>

              {/* Expanded */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                  {event.input && (
                    <div>
                      <span className="text-xs font-semibold text-gray-400 uppercase">Input</span>
                      <pre className="text-xs bg-gray-50 p-3 rounded-lg mt-1 whitespace-pre-wrap text-gray-700 overflow-x-auto">
                        {event.input}
                      </pre>
                    </div>
                  )}
                  {event.output && (
                    <div>
                      <span className="text-xs font-semibold text-gray-400 uppercase">Output</span>
                      <pre className="text-xs bg-gray-50 p-3 rounded-lg mt-1 whitespace-pre-wrap text-gray-700 overflow-x-auto max-h-48 overflow-y-auto">
                        {event.output}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
