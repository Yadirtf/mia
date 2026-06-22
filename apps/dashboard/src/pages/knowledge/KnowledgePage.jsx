// pages/knowledge/KnowledgePage.jsx — Base de conocimiento del bot
import { useState, useEffect, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { api } from '../../services/api.js';
import toast from 'react-hot-toast';
import { BookOpen, Upload, Link, FileText, Trash2, CheckCircle, Loader2, AlertCircle, Plus } from 'lucide-react';
import './KnowledgePage.css';

const STATUS_ICONS = {
  PENDING:    { icon: Loader2, color: 'var(--text-muted)',           label: 'Pendiente' },
  PROCESSING: { icon: Loader2, color: 'var(--color-brand-400)',      label: 'Procesando...' },
  READY:      { icon: CheckCircle, color: 'var(--color-success-400)', label: 'Listo' },
  ERROR:      { icon: AlertCircle, color: 'var(--color-danger-400)', label: 'Error' },
};

export default function KnowledgePage() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('upload');
  const [textForm, setTextForm] = useState({ name: '', content: '', type: 'TEXT' });
  const [urlForm, setUrlForm] = useState({ name: '', sourceUrl: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { loadDocs(); }, []);

  async function loadDocs() {
    setLoading(true);
    try {
      const res = await api.get('/knowledge');
      setDocs(res.data.data || []);
    } catch {
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }

  const onDrop = useCallback(async (acceptedFiles) => {
    for (const file of acceptedFiles) {
      const formData = new FormData();
      formData.append('file', file);
      try {
        await api.post('/knowledge/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(`"${file.name}" subido y en procesamiento`);
        loadDocs();
      } catch (err) {
        toast.error(`Error al subir "${file.name}"`);
      }
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    maxSize: 10 * 1024 * 1024,
  });

  async function submitText(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/knowledge/text', textForm);
      toast.success('Información agregada y en procesamiento');
      setTextForm({ name: '', content: '', type: 'TEXT' });
      loadDocs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitUrl(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/knowledge/url', urlForm);
      toast.success('URL encolada para procesamiento');
      setUrlForm({ name: '', sourceUrl: '' });
      loadDocs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al procesar URL');
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteDoc(id) {
    if (!confirm('¿Eliminar este documento de la base de conocimiento?')) return;
    try {
      await api.delete(`/knowledge/${id}`);
      toast.success('Documento eliminado');
      setDocs(d => d.filter(doc => doc.id !== id));
    } catch {
      toast.error('Error al eliminar');
    }
  }

  return (
    <div className="knowledge-page animate-in">
      <div className="knowledge-header">
        <div>
          <h1>Base de Conocimiento</h1>
          <p className="text-secondary">Entrena a tu bot con la información de tu negocio</p>
        </div>
        <div className="knowledge-stats">
          <div className="k-stat">
            <span className="k-stat-value">{docs.filter(d => d.status === 'READY').length}</span>
            <span className="k-stat-label">Documentos listos</span>
          </div>
          <div className="k-stat">
            <span className="k-stat-value">{docs.reduce((s, d) => s + (d.chunkCount || 0), 0)}</span>
            <span className="k-stat-label">Fragmentos de conocimiento</span>
          </div>
        </div>
      </div>

      <div className="knowledge-grid">
        {/* ─── Panel izquierdo: agregar conocimiento ─── */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Agregar información</h3>

          {/* Tabs */}
          <div className="k-tabs">
            {[
              { id: 'upload', label: 'Subir Archivo', icon: Upload },
              { id: 'text', label: 'Texto / FAQ', icon: FileText },
              { id: 'url', label: 'URL de Web', icon: Link },
            ].map(tab => (
              <button
                key={tab.id}
                className={`k-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <tab.icon size={14} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab: Upload */}
          {activeTab === 'upload' && (
            <div {...getRootProps()} className={`dropzone ${isDragActive ? 'dragover' : ''}`}>
              <input {...getInputProps()} />
              <Upload size={32} style={{ color: 'var(--color-brand-400)', marginBottom: 12 }} />
              <p style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                {isDragActive ? 'Suelta aquí...' : 'Arrastra archivos o haz clic'}
              </p>
              <p className="text-sm text-muted">PDF o DOCX hasta 10 MB</p>
            </div>
          )}

          {/* Tab: Texto */}
          {activeTab === 'text' && (
            <form onSubmit={submitText} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="label">Nombre de la información</label>
                <input className="input" placeholder="ej. Horarios de atención"
                  value={textForm.name} onChange={e => setTextForm(f => ({ ...f, name: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Tipo</label>
                <select className="input" value={textForm.type}
                  onChange={e => setTextForm(f => ({ ...f, type: e.target.value }))}>
                  <option value="TEXT">Texto libre</option>
                  <option value="FAQ">Pregunta y respuesta</option>
                </select>
              </div>
              <div>
                <label className="label">Contenido</label>
                <textarea className="input" rows={6}
                  placeholder="Escribe aquí la información que debe conocer el bot..."
                  value={textForm.content}
                  onChange={e => setTextForm(f => ({ ...f, content: e.target.value }))}
                  style={{ resize: 'vertical' }} required />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting && <Loader2 size={14} className="spin" />}
                Guardar y entrenar
              </button>
            </form>
          )}

          {/* Tab: URL */}
          {activeTab === 'url' && (
            <form onSubmit={submitUrl} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="label">Nombre</label>
                <input className="input" placeholder="ej. Menú en línea"
                  value={urlForm.name} onChange={e => setUrlForm(f => ({ ...f, name: e.target.value }))} required />
              </div>
              <div>
                <label className="label">URL de la página web</label>
                <input className="input" type="url" placeholder="https://tu-negocio.com/menu"
                  value={urlForm.sourceUrl} onChange={e => setUrlForm(f => ({ ...f, sourceUrl: e.target.value }))} required />
              </div>
              <p className="text-sm text-muted">
                MIA extraerá automáticamente el texto de esta página y lo usará para responder preguntas.
              </p>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting && <Loader2 size={14} className="spin" />}
                Procesar URL
              </button>
            </form>
          )}
        </div>

        {/* ─── Panel derecho: lista de documentos ─── */}
        <div>
          <h3 style={{ marginBottom: 16 }}>
            Documentos ({docs.length})
          </h3>
          {loading ? (
            <div className="empty-state"><Loader2 size={32} className="spin" /></div>
          ) : docs.length === 0 ? (
            <div className="empty-state card">
              <BookOpen size={40} />
              <p>Aún no tienes documentos. ¡Agrega la primera información!</p>
            </div>
          ) : (
            <div className="docs-list">
              {docs.map(doc => {
                const statusInfo = STATUS_ICONS[doc.status] || STATUS_ICONS.PENDING;
                return (
                  <div key={doc.id} className="doc-item">
                    <div className="doc-icon">
                      <BookOpen size={16} style={{ color: 'var(--color-brand-400)' }} />
                    </div>
                    <div className="doc-info">
                      <div className="doc-name">{doc.name}</div>
                      <div className="doc-meta">
                        <span className="badge badge-info">{doc.type}</span>
                        {doc.chunkCount > 0 && (
                          <span className="text-xs text-muted">{doc.chunkCount} fragmentos</span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <statusInfo.icon
                        size={14}
                        style={{
                          color: statusInfo.color,
                          animation: doc.status === 'PROCESSING' ? 'spin 1s linear infinite' : 'none',
                        }}
                      />
                      <span style={{ fontSize: 12, color: statusInfo.color }}>{statusInfo.label}</span>
                      <button className="btn btn-ghost btn-icon btn-sm"
                        onClick={() => deleteDoc(doc.id)} title="Eliminar">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
