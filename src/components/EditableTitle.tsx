import React, {useEffect, useRef, useState} from 'react';

interface EditableTitleProps {
  value: string;
  isAdmin: boolean;
  onSave: (next: string) => void;
  className?: string;
  style?: React.CSSProperties;
  maxLength?: number;
  as?: 'span' | 'h2' | 'div';
}

export const EditableTitle: React.FC<EditableTitleProps> = ({
  value,
  isAdmin,
  onSave,
  className = '',
  style,
  maxLength = 60,
  as: Tag = 'span',
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (!isAdmin) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }

  const commit = () => {
    const trimmed = draft.trim().slice(0, maxLength);
    setEditing(false);
    if (trimmed && trimmed !== value) {
      onSave(trimmed);
    } else {
      setDraft(value);
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        maxLength={maxLength}
        onChange={(e) => setDraft(e.target.value)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDoubleClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(value);
            setEditing(false);
          }
        }}
        onBlur={commit}
        className={`rounded px-1.5 py-0.5 text-inherit outline-none ring-1 ring-current ${className}`}
        style={{
          ...style,
          backgroundColor: 'rgba(0,0,0,0.22)',
          width: `${Math.min(28, Math.max(8, draft.length + 2))}ch`,
        }}
      />
    );
  }

  return (
    <Tag
      className={`cursor-text decoration-dashed underline-offset-4 hover:underline ${className}`}
      style={style}
      title="Klik 2x untuk edit judul (Admin)"
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDraft(value);
        setEditing(true);
      }}
    >
      {value}
    </Tag>
  );
};
