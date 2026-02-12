'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProjectById, Project } from '@/lib/storage';
import ReactMarkdown from 'react-markdown';

interface Source {
    docsUrl: string;
    pageNo: number;
    docsName: string;
}

interface ChatEntry {
    role: 'user' | 'ai';
    content: string;
    sources?: Source[];
}

export default function ChatPage() {
    const params = useParams();
    const router = useRouter();
    const projectId = params.id as string;

    const [project, setProject] = useState<Project | null>(null);
    const [messages, setMessages] = useState<ChatEntry[]>([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [activeSources, setActiveSources] = useState<Source[]>([]);
    const chatEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const p = getProjectById(projectId);
        if (!p) {
            router.push('/');
            return;
        }
        setProject(p);
    }, [projectId, router]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSend = async () => {
        if (!query.trim() || loading) return;

        const userQuery = query.trim();
        setQuery('');
        setMessages(prev => [...prev, { role: 'user', content: userQuery }]);
        setLoading(true);

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: userQuery, projectId }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Chat failed');
            }

            const aiEntry: ChatEntry = {
                role: 'ai',
                content: data.answer,
                sources: data.sources,
            };
            setMessages(prev => [...prev, aiEntry]);
            setActiveSources(data.sources || []);
        } catch (err) {
            setMessages(prev => [...prev, {
                role: 'ai',
                content: `Error: ${(err as Error).message}`
            }]);
        } finally {
            setLoading(false);
        }
    };

    if (!project) return null;

    return (
        <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
            {/* Main Chat Area */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                {/* Top Bar */}
                <div style={{
                    padding: '12px 24px',
                    borderBottom: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: 'var(--bg-secondary)',
                }}>
                    <button className="btn btn-ghost" onClick={() => router.push(`/project/${projectId}`)} style={{ padding: 6 }}>
                        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </button>
                    <div>
                        <h2 style={{ fontSize: 15, fontWeight: 600 }}>{project.name}</h2>
                        <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Chat with your documents</p>
                    </div>
                </div>

                {/* Messages */}
                <div style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                }}>
                    {messages.length === 0 && (
                        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
                            <div style={{ fontSize: 48 }}>💬</div>
                            <h3 style={{ fontSize: 18, fontWeight: 600 }}>Ask a question</h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: 13, textAlign: 'center', maxWidth: 400 }}>
                                Your AI assistant will search through {project.docs.length} document{project.docs.length !== 1 ? 's' : ''} to find the answer.
                            </p>
                        </div>
                    )}

                    {messages.map((msg, i) => (
                        <div key={i} style={{ display: 'flex', flexDirection: 'column' }}>
                            <div className={msg.role === 'user' ? 'chat-bubble chat-bubble-user' : 'chat-bubble chat-bubble-ai'}>
                                {msg.role === 'ai' ? (
                                    <div className="markdown-body">
                                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                                    </div>
                                ) : (
                                    <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                                )}
                                {msg.sources && msg.sources.length > 0 && (
                                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-color)', fontSize: 12, color: 'var(--text-muted)' }}>
                                        <strong style={{ color: 'var(--text-secondary)' }}>Sources:</strong>{' '}
                                        {msg.sources.map((s, j) => (
                                            <span key={j}>
                                                {j > 0 && ' · '}
                                                <a
                                                    href={`${s.docsUrl}#page=${s.pageNo}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{ color: 'var(--accent-light)', textDecoration: 'none' }}
                                                >
                                                    {s.docsName} (p.{s.pageNo})
                                                </a>
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="chat-bubble chat-bubble-ai" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="spinner" />
                            <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Searching documents...</span>
                        </div>
                    )}

                    <div ref={chatEndRef} />
                </div>

                {/* Input Bar */}
                <div style={{
                    padding: '16px 24px',
                    borderTop: '1px solid var(--border-color)',
                    background: 'var(--bg-secondary)',
                }}>
                    <div style={{ display: 'flex', gap: 8, maxWidth: 800, margin: '0 auto' }}>
                        <input
                            className="input"
                            placeholder="Ask a question about your documents..."
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSend()}
                            disabled={loading}
                        />
                        <button
                            className="btn btn-primary"
                            onClick={handleSend}
                            disabled={!query.trim() || loading}
                            style={{ minWidth: 44, padding: '10px 14px' }}
                        >
                            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            {/* Right Sidebar: Doc Resources with PDF Preview */}
            <div style={{
                width: 340,
                borderLeft: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
            }}>
                <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600 }}>📚 Doc Resources</h3>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        Source pages from your query results
                    </p>
                </div>

                <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {activeSources.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '32px 8px' }}>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                Source pages will appear here after you ask a question.
                            </p>
                        </div>
                    ) : (
                        activeSources.map((source, i) => (
                            <a
                                key={i}
                                href={`${source.docsUrl}#page=${source.pageNo}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="source-card"
                                style={{ textDecoration: 'none', display: 'block' }}
                            >
                                {/* PDF Page Preview */}
                                <div style={{
                                    width: '100%',
                                    height: 180,
                                    borderRadius: 8,
                                    overflow: 'hidden',
                                    marginBottom: 10,
                                    background: '#fff',
                                    border: '1px solid var(--border-color)',
                                    position: 'relative',
                                }}>
                                    <iframe
                                        src={`${source.docsUrl}#page=${source.pageNo}&view=FitH`}
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            border: 'none',
                                            pointerEvents: 'none',
                                        }}
                                        title={`${source.docsName} - Page ${source.pageNo}`}
                                    />
                                    <div style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        right: 0,
                                        bottom: 0,
                                        cursor: 'pointer',
                                    }} />
                                </div>
                                {/* Source Info */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div>
                                        <p style={{
                                            fontSize: 13, fontWeight: 500, color: 'var(--text-primary)',
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            maxWidth: 220,
                                        }}>
                                            {source.docsName}
                                        </p>
                                        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                            Page {source.pageNo}
                                        </p>
                                    </div>
                                    <div style={{
                                        padding: '4px 8px',
                                        borderRadius: 6,
                                        background: 'rgba(124, 58, 237, 0.15)',
                                        color: 'var(--accent-light)',
                                        fontSize: 11,
                                        fontWeight: 600,
                                    }}>
                                        p.{source.pageNo}
                                    </div>
                                </div>
                            </a>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
