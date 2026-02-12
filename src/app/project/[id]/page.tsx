'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProjectById, addDocToProject, Project, ProjectDoc } from '@/lib/storage';

export default function ProjectPage() {
    const params = useParams();
    const router = useRouter();
    const projectId = params.id as string;
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [project, setProject] = useState<Project | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadStatus, setUploadStatus] = useState('');

    useEffect(() => {
        const p = getProjectById(projectId);
        if (!p) {
            router.push('/');
            return;
        }
        setProject(p);
    }, [projectId, router]);

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        setUploadStatus(`Uploading ${file.name}...`);

        try {
            const formData = new FormData();
            formData.append('projectId', projectId);
            formData.append('file', file);

            const res = await fetch('/api/ingest', {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Upload failed');
            }

            // Save doc reference to localStorage
            const doc: ProjectDoc = {
                name: data.docs,
                url: data.pdfUrl,
                uploadedAt: new Date().toISOString(),
            };
            addDocToProject(projectId, doc);
            setProject(getProjectById(projectId)!);
            setUploadStatus(`✓ ${file.name} uploaded successfully (${data.chunksProcessed} chunks)`);
        } catch (err) {
            setUploadStatus(`✗ Error: ${(err as Error).message}`);
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    if (!project) return null;

    return (
        <div className="page-container" style={{ maxWidth: 900 }}>
            {/* Header */}
            <div style={{ marginBottom: 32 }}>
                <button className="btn btn-ghost" onClick={() => router.push('/')} style={{ marginBottom: 16, fontSize: 13 }}>
                    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M15 18l-6-6 6-6" />
                    </svg>
                    Back to projects
                </button>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                        <h1 style={{ fontSize: 26, fontWeight: 700 }}>{project.name}</h1>
                        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
                            Project ID: <code style={{ background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>{project.id}</code>
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button
                            className="btn btn-outline"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                        >
                            {uploading ? (
                                <><div className="spinner" /> Uploading...</>
                            ) : (
                                <>
                                    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                        <path d="M12 5v14M5 12h14" />
                                    </svg>
                                    Upload Docs
                                </>
                            )}
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={() => router.push(`/project/${project.id}/chat`)}
                            disabled={project.docs.length === 0}
                        >
                            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                            </svg>
                            Chat with Docs
                        </button>
                    </div>
                </div>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt"
                    onChange={handleUpload}
                    style={{ display: 'none' }}
                />
            </div>

            {/* Upload Status */}
            {uploadStatus && (
                <div style={{
                    padding: '12px 16px',
                    borderRadius: 'var(--radius)',
                    marginBottom: 20,
                    fontSize: 13,
                    background: uploadStatus.startsWith('✓') ? 'rgba(34, 197, 94, 0.1)' : uploadStatus.startsWith('✗') ? 'rgba(239, 68, 68, 0.1)' : 'rgba(124, 58, 237, 0.1)',
                    color: uploadStatus.startsWith('✓') ? 'var(--success)' : uploadStatus.startsWith('✗') ? 'var(--danger)' : 'var(--accent-light)',
                    border: `1px solid ${uploadStatus.startsWith('✓') ? 'rgba(34,197,94,0.2)' : uploadStatus.startsWith('✗') ? 'rgba(239,68,68,0.2)' : 'rgba(124,58,237,0.2)'}`,
                }}>
                    {uploadStatus}
                </div>
            )}

            {/* Docs List */}
            <div>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                    All Documents ({project.docs.length})
                </p>

                {project.docs.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>📄</div>
                        <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>No documents yet</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                            Upload PDF or TXT documents to start building your knowledge base.
                        </p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {project.docs.map((doc, i) => (
                            <div key={i} className="card" style={{ padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <div style={{
                                        width: 36, height: 36, borderRadius: 8,
                                        background: doc.name.endsWith('.txt') ? 'rgba(59, 130, 246, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 11, fontWeight: 700, color: doc.name.endsWith('.txt') ? '#3b82f6' : '#ef4444'
                                    }}>
                                        {doc.name.endsWith('.txt') ? 'TXT' : 'PDF'}
                                    </div>
                                    <div>
                                        <p style={{ fontWeight: 500, fontSize: 14 }}>{doc.name}</p>
                                        <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 2 }}>
                                            Uploaded {new Date(doc.uploadedAt).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                                <a
                                    href={doc.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-ghost"
                                    style={{ fontSize: 13 }}
                                    onClick={e => e.stopPropagation()}
                                >
                                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                        <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
                                    </svg>
                                    Open File
                                </a>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
