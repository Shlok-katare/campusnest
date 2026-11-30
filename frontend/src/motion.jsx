import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue } from 'framer-motion';

export const SPRING = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 };

/** Reusable scroll-triggered fade-up reveal (550ms, once: true). */
export function FadeInView({ children, delay = 0, y = 20, className = '' }) {
    return (
        <motion.div
            initial={{ opacity: 0, y }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
            className={className}
        >
            {children}
        </motion.div>
    );
}

/** Counts up smoothly from 0 when scrolled into view (once: true). */
export function AnimatedCounter({ value, prefix = '', format }) {
    const ref = useRef(null);
    const inView = useInView(ref, { once: true, amount: 0.4 });
    const mv = useMotionValue(0);
    const [display, setDisplay] = useState(() => (format ? format(0) : `${prefix}0`));

    useEffect(() => {
        if (!inView) return undefined;
        const controls = animate(mv, Number(value) || 0, {
            duration: 0.85,
            ease: [0.22, 1, 0.36, 1],
            onUpdate: (latest) => {
                const rounded = Math.round(latest);
                setDisplay(format ? format(rounded) : `${prefix}${rounded}`);
            }
        });
        return () => controls.stop();
    }, [inView, value, prefix, format, mv]);

    return <span ref={ref}>{display}</span>;
}

/** Cycles through search placeholder examples with a smooth typewriter effect. */
export function useTypewriterPlaceholder(phrases, enabled = true) {
    const [index, setIndex] = useState(0);
    const [subIndex, setSubIndex] = useState(0);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        if (!enabled || phrases.length === 0) return undefined;
        if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return undefined;
        }
        const current = phrases[index];
        if (!deleting && subIndex === current.length) {
            const pause = setTimeout(() => setDeleting(true), 1800);
            return () => clearTimeout(pause);
        }
        if (deleting && subIndex === 0) {
            setDeleting(false);
            setIndex((i) => (i + 1) % phrases.length);
            return undefined;
        }
        const timer = setTimeout(
            () => setSubIndex((s) => s + (deleting ? -1 : 1)),
            deleting ? 24 : 48
        );
        return () => clearTimeout(timer);
    }, [phrases, index, subIndex, deleting, enabled]);

    if (!phrases.length) return '';
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return phrases[0];
    }
    return phrases[index].slice(0, subIndex) || ' ';
}
