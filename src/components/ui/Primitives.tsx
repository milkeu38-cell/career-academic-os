import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
import {Icon, type IconName} from './Icon';

/* ============================================================================
 * 1. StatusDot — 6px semantic indicator with optional pulse animation
 * ============================================================================ */

export type StatusDotTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'accent'
  | 'info'
  | 'indigo'
  | 'neutral';

export interface StatusDotProps {
  tone?: StatusDotTone;
  pulse?: boolean;
  size?: number;
  label?: string;
  className?: string;
}

export function StatusDot({
  tone = 'neutral',
  pulse = false,
  size = 6,
  label,
  className,
}: StatusDotProps) {
  return (
    <span
      className={['os-status-dot', pulse ? 'is-pulse' : '', className].filter(Boolean).join(' ')}
      data-tone={tone}
      style={{width: size, height: size}}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
    />
  );
}

/* ============================================================================
 * 2. KbdHint — Sculpted keyboard shortcut keycap(s)
 * ============================================================================ */

export interface KbdHintProps {
  keys: string | string[];
  className?: string;
}

export function KbdHint({keys, className}: KbdHintProps) {
  const list = Array.isArray(keys) ? keys : [keys];
  if (list.length === 1) {
    return <kbd className={['os-kbd', className].filter(Boolean).join(' ')}>{list[0]}</kbd>;
  }
  return (
    <span className={['os-kbd-group', className].filter(Boolean).join(' ')}>
      {list.map((k, idx) => (
        <kbd key={`${k}-${idx}`} className="os-kbd">
          {k}
        </kbd>
      ))}
    </span>
  );
}

/* ============================================================================
 * 3. SegmentedControl — Precision switch with elevated dark active pill
 * ============================================================================ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  count?: number;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = options.filter((o) => !o.disabled);
    if (!enabled.length) return;
    const curIndex = enabled.findIndex((o) => o.value === value);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = enabled[(curIndex + 1 + enabled.length) % enabled.length];
      if (next) onChange(next.value);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = enabled[(curIndex - 1 + enabled.length) % enabled.length];
      if (prev) onChange(prev.value);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-size={size}
      className={['os-seg', fullWidth ? 'is-full' : '', className].filter(Boolean).join(' ')}
      onKeyDown={handleKeyDown}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={opt.disabled}
            className={`os-seg-item${isActive ? ' is-active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {opt.icon && <Icon name={opt.icon} size={size === 'sm' ? 13 : 14} />}
            <span>{opt.label}</span>
            {opt.count !== undefined && <span className="os-seg-count os-num">{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * 4. SectionHeader — Concise architectural header with right action slot
 * ============================================================================ */

export interface SectionHeaderProps {
  title: string;
  meta?: React.ReactNode;
  icon?: IconName;
  actions?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function SectionHeader({
  title,
  meta,
  icon,
  actions,
  compact = false,
  className,
}: SectionHeaderProps) {
  return (
    <div className={['os-sec-header', compact ? 'is-compact' : '', className].filter(Boolean).join(' ')}>
      <div className="os-sec-header-main">
        {icon && (
          <span className="os-sec-header-icon">
            <Icon name={icon} size={15} />
          </span>
        )}
        <h2 className="os-sec-header-title">{title}</h2>
        {meta !== undefined && meta !== null && <span className="os-sec-header-meta">{meta}</span>}
      </div>
      {actions && <div className="os-sec-header-actions">{actions}</div>}
    </div>
  );
}

/* ============================================================================
 * 5. EmptyState — Restrained icon + 1-line message + optional single CTA
 * ============================================================================ */

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: IconName;
  };
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={['os-empty-state', compact ? 'is-compact' : '', className].filter(Boolean).join(' ')}
    >
      <span className="os-empty-state-icon">
        <Icon name={icon} size={18} />
      </span>
      <p className="os-empty-state-title">{title}</p>
      {description && <p className="os-empty-state-desc">{description}</p>}
      {action && (
        <button type="button" className="os-empty-state-cta" onClick={action.onClick}>
          {action.icon && <Icon name={action.icon} size={14} />}
          <span>{action.label}</span>
        </button>
      )}
    </div>
  );
}

/* ============================================================================
 * 6. SlideDrawer — Right inspector on desktop / Bottom sheet on mobile
 * ============================================================================ */

export interface SlideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: number | string;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SlideDrawer({
  isOpen,
  onClose,
  title,
  subtitle,
  width = 440,
  headerActions,
  footer,
  children,
  className,
}: SlideDrawerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const widthCss = typeof width === 'number' ? `${width}px` : width;

  return (
    <div
      className="os-drawer-backdrop os-no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={['os-drawer', className].filter(Boolean).join(' ')}
        style={{'--os-drawer-w': widthCss} as React.CSSProperties}
      >
        <div className="os-drawer-header">
          <div className="os-drawer-title-wrap">
            <h2 id={titleId} className="os-drawer-title">
              {title}
            </h2>
            {subtitle && <p className="os-drawer-subtitle">{subtitle}</p>}
          </div>
          <div className="os-drawer-header-end">
            {headerActions}
            <button
              type="button"
              className="os-drawer-close"
              onClick={onClose}
              aria-label="드로어 닫기"
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>
        <div className="os-drawer-body">{children}</div>
        {footer && <div className="os-drawer-footer">{footer}</div>}
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. PopoverMenu — Lightweight accessible popover (outside-click & Esc close)
 * ============================================================================ */

export interface PopoverMenuProps {
  trigger: (ctx: {
    isOpen: boolean;
    toggle: () => void;
    close: () => void;
    triggerId: string;
    menuId: string;
  }) => React.ReactNode;
  children: React.ReactNode | ((ctx: {close: () => void}) => React.ReactNode);
  align?: 'start' | 'end';
  width?: number | string;
  ariaLabel: string;
  className?: string;
}

export function PopoverMenu({
  trigger,
  children,
  align = 'end',
  width = 264,
  ariaLabel,
  className,
}: PopoverMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerId = useId();
  const menuId = useId();

  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((v) => !v), []);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        const btn = rootRef.current?.querySelector<HTMLElement>(`#${CSS.escape(triggerId)}`);
        btn?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, triggerId]);

  const widthCss = typeof width === 'number' ? `${width}px` : width;

  return (
    <div ref={rootRef} className={['os-popover-root', className].filter(Boolean).join(' ')}>
      {trigger({isOpen, toggle, close, triggerId, menuId})}
      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label={ariaLabel}
          data-align={align}
          className="os-popover-panel os-no-print"
          style={{width: widthCss}}
        >
          {typeof children === 'function' ? children({close}) : children}
        </div>
      )}
    </div>
  );
}

export interface PopoverMenuItemProps {
  icon?: IconName;
  label: string;
  meta?: React.ReactNode;
  tone?: 'default' | 'danger';
  isSelected?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function PopoverMenuItem({
  icon,
  label,
  meta,
  tone = 'default',
  isSelected = false,
  disabled = false,
  onClick,
}: PopoverMenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`os-popover-item${isSelected ? ' is-selected' : ''}`}
      data-tone={tone}
      aria-checked={isSelected ? true : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="os-popover-item-lead">
        {icon && (
          <span className="os-popover-item-icon">
            <Icon name={icon} size={14} />
          </span>
        )}
        <span className="os-popover-item-label">{label}</span>
      </span>
      {meta !== undefined && meta !== null && <span className="os-popover-item-meta">{meta}</span>}
    </button>
  );
}

export function PopoverMenuDivider() {
  return <div role="separator" className="os-popover-divider" />;
}

export function PopoverMenuHeader({children}: {children: React.ReactNode}) {
  return <div className="os-popover-header">{children}</div>;
}
