import { useState } from 'react';
import { Check, Code, Copy, FileText, Globe, Image, Star, Trash2 } from 'lucide-react';
import type { ClipboardItem } from '../types/clipboard';
import styles from './ClipboardCard.module.css';

const TYPE_ICONS: Record<string, React.ReactNode> = {
  text:  <FileText size={12} />,
  url:   <Globe size={12} />,
  code:  <Code size={12} />,
  html:  <Code size={12} />,
  image: <Image size={12} />,
};

const TYPE_LABELS: Record<string, string> = {
  text:  'Text',
  url:   'URL',
  code:  'Code',
  html:  'HTML',
  image: 'Image',
};

interface Props {
  item: ClipboardItem;
  onCopy: (id: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onToggleFavorite: (id: number) => Promise<void>;
}

export function ClipboardCard({ item, onCopy, onDelete, onToggleFavorite }: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await onCopy(item.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  const time = new Date(item.created_at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isImage = item.content_type === 'image';

  return (
    <div className={`glass-card ${styles.card}`}>
      <div className={styles.body}>
        {isImage ? (
          <img
            className={styles.imagePreview}
            src={`data:image/png;base64,${item.content}`}
            alt="clipboard image"
          />
        ) : (
          <p className={`${styles.preview} ${item.content_type === 'code' ? styles.code : ''}`}>
            {item.preview || item.content}
          </p>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.meta}>
          <span className={styles.typeBadge}>
            {TYPE_ICONS[item.content_type]}
            {TYPE_LABELS[item.content_type] || item.content_type}
          </span>
          <span className={styles.time}>{time}</span>
        </div>

        <div className={styles.actions}>
          <button
            className={`${styles.actionBtn} ${item.is_favorite ? styles.favActive : ''}`}
            onClick={() => onToggleFavorite(item.id)}
            title="Favorite"
          >
            <Star size={13} fill={item.is_favorite ? 'currentColor' : 'none'} />
          </button>
          <button
            className={`${styles.actionBtn} ${styles.deleteBtn}`}
            onClick={() => onDelete(item.id)}
            title="Delete"
          >
            <Trash2 size={13} />
          </button>
          <button
            className={`${styles.actionBtn} ${styles.copyBtn} ${copied ? styles.copied : ''}`}
            onClick={handleCopy}
            title="Copy"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
