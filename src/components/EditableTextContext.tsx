import React, {createContext, useContext, useEffect, useRef, useState} from 'react';

interface EditableTextContextValue {
  isAdmin: boolean;
  texts: Record<string, string>;
  saveText: (id: string, next: string) => void;
}

const EditableTextContext = createContext<EditableTextContextValue>({
  isAdmin: false,
  texts: {},
  saveText: () => {},
});

export const EditableTextProvider: React.FC<{
  isAdmin: boolean;
  texts: Record<string, string>;
  saveText: (id: string, next: string) => void;
  children: React.ReactNode;
}> = ({isAdmin, texts, saveText, children}) => {
  return (
    <EditableTextContext.Provider value={{isAdmin, texts, saveText}}>
      {children}
    </EditableTextContext.Provider>
  );
};

export function useEditableTextValue(id: string, fallback: string): string {
  const {texts} = useContext(EditableTextContext);
  return texts[id] ?? fallback;
}

interface EditableTextProps {
  id: string;
  fallback: string;
  as?: 'span' | 'p' | 'div' | 'h1' | 'h2' | 'h3';
  multiline?: boolean;
  maxLength?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const EditableText: React.FC<EditableTextProps> = ({
  id,
  fallback,
  as: Tag = 'span',
  multiline = false,
  maxLength = 800,
  className = '',
  style,
}) => {
  const {isAdmin, texts, saveText} = useContext(EditableTextContext);
  const currentValue = texts[id] ?? fallback;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(currentValue);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(currentValue);
  }, [currentValue, editing]);

  useEffect(() => {
    if (!editing) return;
    if (multiline && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    } else if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing, multiline]);

  if (!isAdmin) {
    return (
      <Tag className={className} style={style}>
        {currentValue}
      </Tag>
    );
  }

  const commit = () => {
    const trimmed = draft.trim().slice(0, maxLength);
    setEditing(false);
    if (trimmed && trimmed !== currentValue) {
      saveText(id, trimmed);
    } else {
      setDraft(currentValue);
    }
  };

  if (editing) {
    const commonProps = {
      value: draft,
      maxLength,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
      onClick: (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      },
      onDoubleClick: (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      },
      onBlur: commit,
    };

    if (multiline) {
      return (
        <textarea
          ref={textareaRef}
          rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 48)))}
          {...commonProps}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              setDraft(currentValue);
              setEditing(false);
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              commit();
            }
          }}
          className={`w-full rounded px-2 py-1 text-inherit outline-none ring-1 ring-current ${className}`}
          style={{...style, backgroundColor: 'rgba(0,0,0,0.22)'}}
        />
      );
    }

    return (
      <input
        ref={inputRef}
        type="text"
        {...commonProps}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(currentValue);
            setEditing(false);
          }
        }}
        className={`rounded px-1.5 py-0.5 text-inherit outline-none ring-1 ring-current ${className}`}
        style={{
          ...style,
          backgroundColor: 'rgba(0,0,0,0.22)',
          width: `${Math.min(34, Math.max(8, draft.length + 2))}ch`,
        }}
      />
    );
  }

  return (
    <Tag
      className={`cursor-text decoration-dashed underline-offset-4 hover:underline ${className}`}
      style={style}
      title="Klik 2x untuk edit teks (Admin)"
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDraft(currentValue);
        setEditing(true);
      }}
    >
      {currentValue}
    </Tag>
  );
};
