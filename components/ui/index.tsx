import React from 'react';

// Utility function for merging class names
export function cn(...classes: (string | undefined | null | false)[]): string {
    return classes.filter(Boolean).join(' ');
}

// Button variants
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    isLoading?: boolean;
}

export function Button({
    variant = 'primary',
    size = 'md',
    isLoading = false,
    className,
    children,
    disabled,
    ...props
}: ButtonProps) {
    const baseStyles = 'font-bold rounded-lg transition-all duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black';
    
    const variants = {
        primary: 'bg-gradient-to-b from-amber-500 to-amber-700 text-black hover:from-amber-400 hover:to-amber-600 active:from-amber-600 active:to-amber-800 border-2 border-amber-400/50 shadow-lg focus:ring-amber-500',
        secondary: 'bg-gradient-to-b from-gray-600 to-gray-800 text-white hover:from-gray-500 hover:to-gray-700 active:from-gray-700 active:to-gray-900 border border-gray-500/50 shadow-lg focus:ring-gray-500',
        ghost: 'bg-transparent text-white hover:bg-white/10 active:bg-white/20 border border-white/20 focus:ring-white/50',
        danger: 'bg-gradient-to-b from-red-500 to-red-700 text-white hover:from-red-400 hover:to-red-600 active:from-red-600 active:to-red-800 border-2 border-red-400/50 shadow-lg focus:ring-red-500',
    };
    
    const sizes = {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-6 py-3 text-base',
        lg: 'px-8 py-4 text-lg',
    };
    
    return (
        <button
            className={cn(
                baseStyles,
                variants[variant],
                sizes[size],
                (disabled || isLoading) && 'opacity-50 cursor-not-allowed',
                className
            )}
            disabled={disabled || isLoading}
            {...props}
        >
            {isLoading ? (
                <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Loading...
                </span>
            ) : children}
        </button>
    );
}

// Panel component
interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: 'default' | 'solid' | 'bordered';
}

export function Panel({
    variant = 'default',
    className,
    children,
    ...props
}: PanelProps) {
    const variants = {
        default: 'bg-black/80 backdrop-blur-sm border border-white/20',
        solid: 'bg-gray-900 border border-gray-700',
        bordered: 'bg-transparent border-2 border-amber-500/50',
    };
    
    return (
        <div
            className={cn(
                'rounded-lg p-4',
                variants[variant],
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
}

// Progress bar
interface ProgressProps {
    value: number;
    max?: number;
    variant?: 'default' | 'fuel' | 'health' | 'danger';
    showLabel?: boolean;
    label?: string;
    className?: string;
}

export function Progress({
    value,
    max = 100,
    variant = 'default',
    showLabel = false,
    label,
    className,
}: ProgressProps) {
    const percentage = Math.min(100, Math.max(0, (value / max) * 100));
    
    const barColors = {
        default: 'bg-blue-500',
        fuel: 'bg-gradient-to-r from-green-500 to-emerald-400',
        health: 'bg-gradient-to-r from-red-500 to-rose-400',
        danger: percentage < 25 ? 'bg-red-500 animate-pulse' : 'bg-amber-500',
    };
    
    return (
        <div className={cn('w-full', className)}>
            {(showLabel || label) && (
                <div className="flex justify-between text-xs text-white/70 mb-1">
                    <span>{label}</span>
                    <span>{Math.round(percentage)}%</span>
                </div>
            )}
            <div className="h-2 bg-gray-800 rounded-full overflow-hidden border border-white/10">
                <div
                    className={cn(
                        'h-full transition-all duration-300 ease-out rounded-full',
                        barColors[variant]
                    )}
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
}

// Badge component
interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

export function Badge({
    variant = 'default',
    className,
    children,
    ...props
}: BadgeProps) {
    const variants = {
        default: 'bg-gray-600 text-white',
        success: 'bg-green-600 text-white',
        warning: 'bg-amber-500 text-black',
        danger: 'bg-red-600 text-white',
        info: 'bg-blue-600 text-white',
    };
    
    return (
        <span
            className={cn(
                'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                variants[variant],
                className
            )}
            {...props}
        >
            {children}
        </span>
    );
}

// Notification/Toast component
interface NotificationProps {
    message: string;
    type?: 'info' | 'success' | 'warning' | 'error';
    onClose?: () => void;
    duration?: number;
}

export function Notification({
    message,
    type = 'info',
    onClose,
}: NotificationProps) {
    const types = {
        info: 'border-blue-500 text-blue-400',
        success: 'border-green-500 text-green-400',
        warning: 'border-amber-500 text-amber-400',
        error: 'border-red-500 text-red-400',
    };
    
    const icons = {
        info: '💡',
        success: '✅',
        warning: '⚠️',
        error: '❌',
    };
    
    return (
        <div
            className={cn(
                'fixed top-24 left-1/2 -translate-x-1/2 z-50',
                'bg-black/90 px-6 py-3 rounded-lg border-2',
                'animate-bounce-in shadow-2xl',
                types[type]
            )}
        >
            <div className="flex items-center gap-3">
                <span className="text-xl">{icons[type]}</span>
                <span className="font-medium">{message}</span>
                {onClose && (
                    <button
                        onClick={onClose}
                        className="ml-2 text-white/50 hover:text-white"
                    >
                        ×
                    </button>
                )}
            </div>
        </div>
    );
}

// Slider component
interface SliderProps {
    value: number;
    min?: number;
    max?: number;
    step?: number;
    onChange: (value: number) => void;
    label?: string;
    className?: string;
}

export function Slider({
    value,
    min = 0,
    max = 100,
    step = 1,
    onChange,
    label,
    className,
}: SliderProps) {
    return (
        <div className={cn('w-full', className)}>
            {label && (
                <label className="block text-sm text-white/70 mb-2">{label}</label>
            )}
            <input
                type="range"
                value={value}
                min={min}
                max={max}
                step={step}
                onChange={(e) => onChange(Number(e.target.value))}
                className="w-full h-2 bg-gray-800 rounded-lg appearance-none cursor-pointer
                         [&::-webkit-slider-thumb]:appearance-none
                         [&::-webkit-slider-thumb]:w-4
                         [&::-webkit-slider-thumb]:h-4
                         [&::-webkit-slider-thumb]:bg-amber-500
                         [&::-webkit-slider-thumb]:rounded-full
                         [&::-webkit-slider-thumb]:cursor-pointer
                         [&::-webkit-slider-thumb]:shadow-lg
                         [&::-webkit-slider-thumb]:hover:bg-amber-400"
            />
        </div>
    );
}

// Keyboard hint component for controls
interface KeyHintProps {
    keys: string | string[];
    label: string;
    className?: string;
}

export function KeyHint({ keys, label, className }: KeyHintProps) {
    const keyArray = Array.isArray(keys) ? keys : [keys];
    
    return (
        <div className={cn('flex items-center gap-2 text-sm', className)}>
            <div className="flex gap-1">
                {keyArray.map((key, i) => (
                    <kbd
                        key={i}
                        className="px-2 py-1 bg-gray-800 border border-gray-600 rounded text-xs text-white font-mono shadow-sm"
                    >
                        {key}
                    </kbd>
                ))}
            </div>
            <span className="text-white/60">{label}</span>
        </div>
    );
}
