"use client";

import { useState, useEffect } from "react";

export default function Dashboard() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("admin@test.com");
  const [password, setPassword] = useState("123456");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [feedbacks, setFeedbacks] = useState<Record<string, any>[]>([]);
  const [stats, setStats] = useState({ total: 0, open: 0, avgPriority: 0, topTag: "N/A" });
  
  // Filters
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [totalPages, setTotalPages] = useState(1);

  // AI Summary
  const [aiSummary, setAiSummary] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("adminToken");
    if (savedToken) {
      setToken(savedToken);
      fetchFeedbacks(savedToken);
    }
  }, [category, status, search, page, sortBy]);

  const fetchFeedbacks = async (authToken: string) => {
    try {
      const query = new URLSearchParams();
      if (category) query.append("category", category);
      if (status) query.append("status", status);
      if (search) query.append("search", search);
      if (sortBy) query.append("sortBy", sortBy);
      query.append("page", page.toString());
      query.append("limit", "10");

      const res = await fetch(`http://localhost:4000/api/feedback?${query.toString()}`, {
        headers: { "Authorization": `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setFeedbacks(data.data.feedbacks);
        setTotalPages(data.data.pagination.pages);
        calculateStats(data.data.feedbacks, data.data.pagination.total);
      } else if (res.status === 401 || res.status === 403) {
        handleLogout();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const calculateStats = (items: Record<string, any>[], totalCount: number) => {
    const open = items.filter(i => i.status !== "Resolved").length;
    const itemsWithPriority = items.filter(i => i.ai_priority !== undefined);
    const avg = itemsWithPriority.length ? itemsWithPriority.reduce((acc, curr) => acc + curr.ai_priority, 0) / itemsWithPriority.length : 0;
    
    // Most common tag
    const tags = items.flatMap(i => i.ai_tags || []);
    const tagCounts = tags.reduce((acc: any, tag: string) => {
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    }, {});
    const top = Object.keys(tagCounts).length ? Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a])[0] : "N/A";

    setStats({ total: totalCount, open, avgPriority: Math.round(avg * 10) / 10, topTag: top });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    try {
      const res = await fetch("http://localhost:4000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      
      if (data.success) {
        const t = data.data.token;
        localStorage.setItem("adminToken", t);
        setToken(t);
        fetchFeedbacks(t);
      } else {
        setError(data.message || "Invalid credentials");
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message || "Login failed");
      } else {
        setError("Login failed");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    setToken(null);
  };

  const updateStatus = async (id: string, newStatus: string) => {
    if (!token) return;
    try {
      const res = await fetch(`http://localhost:4000/api/feedback/${id}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}` 
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        fetchFeedbacks(token);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getSummary = async () => {
    if (!token) return;
    setLoadingSummary(true);
    try {
      const res = await fetch("http://localhost:4000/api/feedback/summary", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setAiSummary(data.data.summary);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSummary(false);
    }
  };

  if (!token) {
    return (
      <main className="min-h-screen py-16 px-4 bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <div className="max-w-md w-full bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-xl">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-6 text-center">Admin Login</h1>
          {error && <p className="text-red-500 text-sm mb-4 text-center bg-red-50 dark:bg-red-900/20 p-2 rounded">{error}</p>}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1 dark:text-slate-300">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-4 py-2 border rounded-xl dark:bg-slate-700 dark:border-slate-600 dark:text-white" required />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1 dark:text-slate-300">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-4 py-2 border rounded-xl dark:bg-slate-700 dark:border-slate-600 dark:text-white" required />
            </div>
            <button disabled={loading} type="submit" className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all">
              {loading ? "Logging in..." : "Login"}
            </button>
          </form>
          <div className="mt-4 text-center">
            <a href="/" className="text-sm text-indigo-500 hover:underline">Back to Submission Form</a>
          </div>
        </div>
      </main>
    );
  }

  const sentimentColor = (s: string) => {
    switch (s?.toLowerCase()) {
      case "positive": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
      case "negative": return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
      default: return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300";
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "New": return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
      case "In Review": return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
      case "Resolved": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
      default: return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300";
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 sm:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row justify-between items-center bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 gap-4">
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-500">
            FeedPulse Admin
          </h1>
          <div className="flex gap-4 items-center">
            <a href="/" className="text-sm font-medium text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400">View Public Form</a>
            <button onClick={handleLogout} className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors">Logout</button>
          </div>
        </header>

        {/* Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Total Feedback</span>
            <span className="text-3xl font-black text-slate-900 dark:text-white mt-2">{stats.total}</span>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Open Items</span>
            <span className="text-3xl font-black text-blue-600 dark:text-blue-400 mt-2">{stats.open}</span>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Avg Priority</span>
            <span className="text-3xl font-black text-amber-600 dark:text-amber-500 mt-2">{stats.avgPriority} <span className="text-sm font-medium text-slate-400">/ 10</span></span>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Top Tag</span>
            <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-2 break-words">{stats.topTag}</span>
          </div>
        </div>

        {/* AI Summary Section */}
        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-white opacity-10 rounded-full blur-2xl"></div>
          <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                AI Insights
              </h2>
              <p className="text-indigo-100 text-sm mt-1 max-w-2xl">Generate a summary of themes from the past 7 days using Gemini AI.</p>
            </div>
            <button 
              onClick={getSummary} 
              disabled={loadingSummary}
              className="px-5 py-2.5 bg-white text-indigo-600 font-semibold rounded-xl hover:bg-indigo-50 transition-colors shadow-sm disabled:opacity-70 whitespace-nowrap cursor-pointer"
            >
              {loadingSummary ? "Analyzing..." : "Generate Insights"}
            </button>
          </div>
          {aiSummary && (
            <div className="mt-6 p-4 bg-black/20 rounded-xl border border-white/10 backdrop-blur-sm">
              <p className="text-sm leading-relaxed whitespace-pre-line">{aiSummary}</p>
            </div>
          )}
        </div>

        {/* Filters & Actions */}
        <div className="flex flex-col flex-wrap lg:flex-row justify-between gap-4 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
          <div className="flex flex-wrap gap-3">
            <select value={category} onChange={e => setCategory(e.target.value)} className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer">
              <option value="">All Categories</option>
              <option value="Bug">Bug</option>
              <option value="Feature Request">Feature Request</option>
              <option value="Improvement">Improvement</option>
              <option value="Other">Other</option>
            </select>
            <select value={status} onChange={e => setStatus(e.target.value)} className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer">
              <option value="">All Statuses</option>
              <option value="New">New</option>
              <option value="In Review">In Review</option>
              <option value="Resolved">Resolved</option>
            </select>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer">
              <option value="date">Sort: Newest</option>
              <option value="priority_score">Sort: Highest Priority</option>
              <option value="sentiment">Sort: Sentiment</option>
            </select>
          </div>
          <div className="relative border rounded-lg bg-slate-50 dark:bg-slate-700 border-slate-200 dark:border-slate-600">
            <input 
              type="text" 
              placeholder="Search items..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full lg:w-64 px-10 py-2 bg-transparent text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-lg" 
            />
            <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3 focus:outline-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
          </div>
        </div>

        {/* Feedback List */}
        <div className="space-y-4">
          {feedbacks.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 p-10 text-center rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
              <p className="text-slate-500 dark:text-slate-400">No feedback items found matching your criteria.</p>
            </div>
          ) : (
            feedbacks.map((f: any) => (
              <div key={f._id} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 transition-all hover:shadow-md group">
                <div className="flex flex-col lg:flex-row gap-6">
                  {/* Left Column: Core Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${statusColor(f.status)}`}>{f.status}</span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md">{f.category}</span>
                      <span className="text-xs text-slate-400">{new Date(f.createdAt).toLocaleDateString()}</span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{f.title}</h3>
                    <p className="text-slate-600 dark:text-slate-300 text-sm mb-4 line-clamp-2">{f.description}</p>
                    
                    {f.submitterName && <p className="text-xs text-slate-500 font-medium">Submitted by: {f.submitterName} {f.submitterEmail && `(${f.submitterEmail})`}</p>}
                  </div>
                  
                  {/* Right Column: AI & Actions */}
                  <div className="lg:w-80 flex flex-col justify-between bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-700">
                    <div className="space-y-4 mb-4">
                      {f.ai_processed ? (
                        <>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Priority Score</span>
                            <span className={`font-black ${f.ai_priority >= 8 ? 'text-red-500' : f.ai_priority >= 5 ? 'text-amber-500' : 'text-green-500'}`}>{f.ai_priority}/10</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Sentiment</span>
                            <span className={`px-2 py-0.5 rounded text-xs font-bold ${sentimentColor(f.ai_sentiment)}`}>{f.ai_sentiment}</span>
                          </div>
                          {f.ai_tags && f.ai_tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {f.ai_tags.map((tag: string) => (
                                <span key={tag} className="text-[10px] uppercase tracking-wider font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 px-1.5 py-0.5 rounded">{tag}</span>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-sm text-slate-500 flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12V0h4v12l-4 0z"></path></svg>
                          AI Processing...
                        </div>
                      )}
                    </div>
                    
                    <div className="flex gap-2">
                      <select 
                        value={f.status} 
                        onChange={(e) => updateStatus(f._id, e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                       <option value="New">Status: New</option>
                       <option value="In Review">Status: In Review</option>
                       <option value="Resolved">Status: Resolved</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-4 py-8">
            <button 
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 disabled:opacity-50 font-medium text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Page {page} of {totalPages}</span>
            <button 
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 disabled:opacity-50 font-medium text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
        
      </div>
    </main>
  );
}
