import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CloudUpload, FileText, X, Loader2 } from 'lucide-react';
import api, { errMsg, fmtSize } from '../api';
import { useToast } from '../context/ToastContext';
import { CATEGORIES } from '../components/ui';

const ALLOWED = ['pdf', 'docx', 'txt', 'md', 'csv', 'png', 'jpg', 'jpeg', 'webp'];
const MAX_MB = 10;

export default function Upload() {
  const navigate = useNavigate();
  const toast = useToast();
  const inputRef = useRef();
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  const pick = (f) => {
    setError('');
    if (!f) return;
    const ext = f.name.split('.').pop().toLowerCase();
    if (!ALLOWED.includes(ext)) return setError(`".${ext}" files are not supported. Use: ${ALLOWED.join(', ')}.`);
    if (f.size > MAX_MB * 1024 * 1024) return setError(`That file is ${fmtSize(f.size)}. The limit is ${MAX_MB} MB.`);
    if (f.size === 0) return setError('That file is empty.');
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Choose a file to upload.');
    const body = new FormData();
    body.append('file', file);
    if (title.trim()) body.append('title', title.trim());
    if (category) body.append('category', category);
    setBusy(true); setProgress(0); setError('');
    try {
      const { data } = await api.post('/documents', body, { onUploadProgress: (p) => setProgress(Math.round((p.loaded / (p.total || file.size)) * 100)) });
      toast.success('Uploaded. DocuMind is reading it now.');
      navigate(`/documents/${data.document._id}`);
    } catch (err) { setError(errMsg(err)); setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="page-title">Upload a document</h1><p className="mt-1 text-sm text-muted">DocuMind will summarise it, suggest a category and pull out the key fields for you to confirm.</p></div>

      <form onSubmit={submit} className="space-y-5">
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
          className={`card border-2 border-dashed p-8 text-center transition-colors ${drag ? 'border-brand bg-brand-soft' : 'border-line'}`}>
          {file ? (
            <div className="flex items-center justify-center gap-3">
              <FileText className="h-8 w-8 text-brand" />
              <div className="text-left"><p className="font-semibold">{file.name}</p><p className="text-xs text-muted">{fmtSize(file.size)}</p></div>
              {!busy && <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="rounded p-1 hover:bg-paper"><X className="h-4 w-4" /></button>}
            </div>
          ) : (
            <>
              <CloudUpload className="mx-auto mb-3 h-10 w-10 text-muted" />
              <p className="font-semibold">Drag a file here, or <button type="button" className="text-brand underline" onClick={() => inputRef.current.click()}>browse</button></p>
              <p className="mt-1 text-xs text-muted">PDF, Word (.docx), text, CSV or images · up to {MAX_MB} MB</p>
            </>
          )}
          <input ref={inputRef} type="file" className="sr-only" accept={ALLOWED.map((x) => `.${x}`).join(',')} onChange={(e) => pick(e.target.files[0])} aria-label="Choose file" />
        </div>

        {busy && <div><div className="h-2 rounded-full bg-line"><div className="h-2 rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} /></div><p className="mt-1 text-xs text-muted">Uploading… {progress}%</p></div>}
        {error && <p role="alert" className="rounded-md border border-stamp-red/30 bg-red-50 p-3 text-sm text-stamp-red">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="title">Title</label><input id="title" className="input" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} placeholder="Defaults to the file name" /></div>
          <div><label className="label" htmlFor="category">Category</label><select id="category" className="input capitalize" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Let AI decide</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
        </div>

        <button className="btn-primary w-full sm:w-auto" disabled={busy || !file}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Upload and analyse</button>
      </form>
    </div>
  );
}