import { FileImage, FileText, Upload } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { checkFile, isImage } from '../../utils/file.js';
import { formatBytes } from '../../utils/format.js';
import { Button } from '../ui/Button.jsx';

/** Click or drag. Type and size are checked at once; onFile gets a good file or null. */
export function FileDrop({ file, onFile, error, detail, progress = null }) {
  const id = useId();
  const inputRef = useRef(null);
  const [refused, setRefused] = useState(null);
  const [over, setOver] = useState(false);
  const message = refused ?? error;
  const uploading = progress !== null;

  const choose = (next) => {
    if (!next || uploading) return;
    const problem = checkFile(next);
    setRefused(problem);
    if (!problem) onFile(next);
  };
  const drop = (e) => {
    e.preventDefault();
    setOver(false);
    choose(e.dataTransfer.files[0]);
  };
  const Icon = file && isImage(file) ? FileImage : FileText;

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          className="peer sr-only"
          disabled={uploading}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-error` : undefined}
          onChange={(e) => {
            choose(e.target.files[0]);
            e.target.value = ''; // choosing the same file again still counts
          }}
        />
        {file ? (
          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-3">
              <Icon className="size-8 shrink-0 text-link" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{file.name}</p>
                <p className="text-sm text-muted">
                  {formatBytes(file.size)}
                  {detail && ` · ${detail}`}
                </p>
              </div>
              <Button
                variant="ghost"
                disabled={uploading}
                onClick={() => {
                  setRefused(null);
                  onFile(null);
                }}
              >
                Remove
              </Button>
            </div>
            {uploading && <Progress value={progress} />}
            <label htmlFor={id} className="sr-only">
              Choose a PDF or photo instead
            </label>
          </div>
        ) : (
          <label
            htmlFor={id}
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-link hover:border-link hover:bg-brand-soft ${
              over ? 'border-link bg-brand-soft' : 'border-field bg-surface'
            }`}
          >
            <Upload className="size-8 text-link" aria-hidden="true" />
            <span className="font-semibold text-ink">Choose a PDF or photo</span>
            <span className="text-sm text-muted">
              or drag it here. PDF, JPG or PNG, up to 10 MB.
            </span>
          </label>
        )}
      </div>
      {message && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {message}
        </p>
      )}
    </div>
  );
}

function Progress({ value }) {
  return (
    <div className="mt-3">
      <div
        role="progressbar"
        aria-label="Upload"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-line"
      >
        <div className="h-full bg-brand transition-[width]" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-1 text-sm text-muted">
        {value < 100 ? `Uploading, ${value}%` : 'Checking the file and taking your place'}
      </p>
    </div>
  );
}
