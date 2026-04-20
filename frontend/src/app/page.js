"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

const STATUS_STYLES = {
  healthy: "bg-emerald-100 text-emerald-700 border-emerald-200",
  looping: "bg-amber-100 text-amber-700 border-amber-200",
  drifting: "bg-orange-100 text-orange-700 border-orange-200",
  failing: "bg-red-100 text-red-700 border-red-200",
};

const STATUS_DOT = {
  healthy: "bg-emerald-500",
  looping: "bg-amber-500",
  drifting: "bg-orange-500",
  failing: "bg-red-500",
};

export default function Dashboard() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const res = await fetch(`${API_URL}/api/sessions`);
        if (res.ok) setSessions(await res.json());
      } catch (err) {
        console.error("Failed to fetch sessions:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSessions();
    const interval = setInterval(fetchSessions, 5000);
    return () => clearInterval(interval);
  }, []);

  const filtered = filter === "all" ? sessions : sessions.filter((s) => s.status === filter);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">🔍 Agent Monitor</h1>
        <p className="text-gray-500 mt-1">
          {sessions.length} session{sessions.length !== 1 ? "s" : ""} tracked
        </p>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {["all", "healthy", "looping", "drifting", "failing"].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
              filter === s
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}{" "}
            <span className="opacity-70">
              ({s === "all" ? sessions.length : sessions.filter((x) => x.status === s).length})
            </span>
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="text-center py-20 text-gray-400">Loading sessions...</div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <div className="text-center py-20">
          <p className="text-gray-400 text-lg mb-2">No sessions found</p>
          <code className="text-sm bg-gray-100 px-4 py-2 rounded text-indigo-600">
            node simulator/agent.js --scenario all
          </code>
        </div>
      )}

      {/* Session Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((session) => (
          <Link
            key={session.session_id}
            href={`/session/${session.session_id}`}
            className="block bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-gray-300 transition-all"
          >
            {/* Top row */}
            <div className="flex items-center justify-between mb-3">
              <code className="text-sm text-gray-600 truncate max-w-[200px]">
                {session.session_id}
              </code>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${STATUS_STYLES[session.status]}`}
              >
                <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${STATUS_DOT[session.status]}`} />
                {session.status}
              </span>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div className="text-center bg-gray-50 rounded-lg py-2">
                <div className="text-lg font-bold">{session.total_steps}</div>
                <div className="text-xs text-gray-500">Steps</div>
              </div>
              <div className="text-center bg-gray-50 rounded-lg py-2">
                <div className="text-lg font-bold text-emerald-600">{session.success_rate}%</div>
                <div className="text-xs text-gray-500">Success</div>
              </div>
              <div className="text-center bg-gray-50 rounded-lg py-2">
                <div className={`text-lg font-bold ${session.failure_count > 0 ? "text-red-500" : "text-gray-400"}`}>
                  {session.failure_count}
                </div>
                <div className="text-xs text-gray-500">Failures</div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-1.5 flex-wrap">
              {Object.entries(session.action_distribution).map(([action, count]) => (
                <span key={action} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                  {action.replace("_", " ")} ({count})
                </span>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
