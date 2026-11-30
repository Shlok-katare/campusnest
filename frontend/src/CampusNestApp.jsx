import './index.css';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Building2,
    MapPin,
    CheckCircle2,
    Clock,
    IndianRupee,
    PlusCircle,
    Utensils,
    Shirt,
    Bike,
    X,
    UserCheck,
    Search,
    Heart,
    SlidersHorizontal,
    BedDouble,
    Phone,
    ShieldCheck,
    ChevronLeft,
    ChevronRight,
    SearchX,
    Loader2,
    KeyRound,
    AlertTriangle,
    RefreshCw,
    Wallet,
    ImagePlus,
    Sparkles,
    ChevronDown,
    MessageCircle
} from 'lucide-react';
import {
    AnimatePresence,
    MotionConfig,
    motion,
    useMotionTemplate,
    useMotionValue,
    useMotionValueEvent,
    useScroll,
    useSpring
} from 'framer-motion';
import { AnimatedCounter, FadeInView, SPRING, useTypewriterPlaceholder } from './motion';
import { api, ApiError } from './api';
import { MAX_PHOTOS, optimizedImage, prepareImage, uploadConfigured, uploadImage } from './upload';
import { getOptimizedImageUrl } from './utils/optimizeImage';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const HUBS = [
    'IIT Hyderabad (Kandi)',
    'DU North Campus (Delhi)',
    'Christ University (Bangalore)',
    'IIT Bombay (Powai)'
];
const TYPES = ['PG / Hostel', 'Flat Sharing'];
const GENDERS = ['Boys', 'Girls', 'Any'];
const SHARING = ['Single', 'Double Sharing', 'Triple Sharing', 'Private Room in Flat'];
const AMENITY_OPTIONS = [
    'Meals Included',
    'Wi-Fi',
    'RO Water',
    'Power Backup',
    'Washing Machine',
    'AC',
    'Attached Washroom',
    '24/7 Security',
    'Bike Parking',
    'Refrigerator'
];
const SORTS = [
    { value: 'newest', label: 'Newest first' },
    { value: 'rent_asc', label: 'Rent: low to high' },
    { value: 'rent_desc', label: 'Rent: high to low' },
    { value: 'distance', label: 'Nearest to campus' }
];
const MAX_RENT = 20000;

const DEFAULT_FILTERS = {
    q: '',
    hub: 'ALL',
    type: 'ALL',
    gender: 'ALL',
    source: 'ALL',
    maxRent: MAX_RENT,
    amenities: [],
    verifiedOnly: false,
    savedOnly: false,
    sort: 'newest'
};

const EMPTY_FORM = {
    title: '',
    type: 'PG / Hostel',
    hub: HUBS[0],
    distanceKm: '',
    rent: '',
    deposit: '',
    gender: 'Boys',
    sharing: 'Double Sharing',
    availableBeds: 1,
    amenities: ['Wi-Fi', 'RO Water', 'Power Backup'],
    rules: '',
    imageUrl: '',
    phone: '',
    submitterName: '',
    role: 'Senior Student (Outgoing)',
    landlordName: ''
};

const CAMPUS_SERVICES = [
    {
        id: 1,
        name: 'Annapurna Daily Tiffin Express',
        category: 'Meal Service',
        icon: Utensils,
        price: '₹2,800/month',
        description: 'Fresh homemade lunch & dinner delivered directly to hostel gate or flat.',
        tag: 'Most Popular'
    },
    {
        id: 2,
        name: 'DhobiGhat Campus Laundry',
        category: 'Laundry',
        icon: Shirt,
        price: '₹899/month (40 pcs)',
        description: 'Twice-weekly door pickup, wash, iron, and same-bag return within 48 hours.',
        tag: 'Fast Turnaround'
    },
    {
        id: 3,
        name: 'CampusRide EV Scooty Rental',
        category: 'Mobility',
        icon: Bike,
        price: '₹1,499/month',
        description: 'Keyless electric scooter subscription with campus charging station access.',
        tag: 'Zero Petrol'
    }
];

const GLOBAL_CSS = `
.cn-root { font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif; letter-spacing: normal; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
.cn-root * { letter-spacing: inherit; }
.tabular-nums { font-variant-numeric: tabular-nums; }
`;

const focusRing =
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const loadStored = (storage, key, fallback) => {
    try {
        const raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
};

const saveStored = (storage, key, value) => {
    try {
        if (value === null || value === '' || value === undefined) storage.removeItem(key);
        else storage.setItem(key, JSON.stringify(value));
    } catch {
        /* storage unavailable - ignore */
    }
};

const formatINR = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const PHONE_RE = /^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;
const URL_RE = /^https?:\/\/\S+$/i;

const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
const isNewListing = (p) => Date.now() - p.createdAt < THREE_DAYS;

/* ------------------------------------------------------------------ */
/* Small presentational components                                     */
/* ------------------------------------------------------------------ */

function Toast({ message, onClose }) {
    return (
        <AnimatePresence>
            {message && (
                <motion.div
                    key="cn-toast"
                    role="status"
                    initial={{ opacity: 0, y: 20, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 14, scale: 0.96 }}
                    transition={SPRING}
                    className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] bg-slate-900/95 backdrop-blur-md text-white text-xs font-medium px-4 py-3 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-3"
                >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span>{message}</span>
                    <button
                        onClick={onClose}
                        aria-label="Dismiss"
                        className="text-slate-400 hover:text-white transition"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

function StatusBadge({ status }) {
    return status === 'VERIFIED' ? (
        <span className="flex items-center gap-1 bg-emerald-600/90 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-md shadow">
            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
        </span>
    ) : (
        <span className="flex items-center gap-1 bg-amber-500/90 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-md shadow">
            <Clock className="w-3.5 h-3.5" /> Pending Verification
        </span>
    );
}

function Field({ label, error, children }) {
    return (
        <div>
            <label className="block font-semibold text-slate-700 mb-1">{label}</label>
            {children}
            {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}
        </div>
    );
}

const inputCls =
    'w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none bg-white';

function SkeletonCard() {
    return (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="h-48 cn-shimmer" />
            <div className="p-5 space-y-3">
                <div className="h-5 w-24 cn-shimmer rounded-md" />
                <div className="h-4 w-3/4 cn-shimmer rounded-md" />
                <div className="h-3 w-1/2 cn-shimmer rounded-md" />
                <div className="flex gap-2 pt-2">
                    <div className="h-5 w-16 cn-shimmer rounded-md" />
                    <div className="h-5 w-20 cn-shimmer rounded-md" />
                    <div className="h-5 w-14 cn-shimmer rounded-md" />
                </div>
            </div>
        </div>
    );
}

function PropertyCard({ property, saved, onToggleSave, onOpen, index }) {
    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);
    const rotateX = useSpring(useMotionValue(0), { stiffness: 260, damping: 24 });
    const rotateY = useSpring(useMotionValue(0), { stiffness: 260, damping: 24 });
    const spotlight = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, rgba(56, 189, 248, 0.14), transparent 75%)`;

    const handleMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        mouseX.set(x);
        mouseY.set(y);
        const rx = ((y / rect.height) - 0.5) * -6;
        const ry = ((x / rect.width) - 0.5) * 6;
        rotateX.set(rx);
        rotateY.set(ry);
    };

    const handleMouseLeave = () => {
        rotateX.set(0);
        rotateY.set(0);
    };

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{
                layout: SPRING,
                opacity: { duration: 0.25 },
                y: { duration: 0.34, delay: Math.min(index, 8) * 0.04, ease: [0.22, 1, 0.36, 1] }
            }}
            style={{ rotateX, rotateY, transformPerspective: 900 }}
            whileHover={{ y: -6 }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative bg-white/90 backdrop-blur-md rounded-2xl border border-blue-100/90 overflow-hidden shadow-md shadow-blue-950/5 hover:shadow-xl hover:shadow-blue-600/15 hover:border-blue-300/80 transition-shadow duration-300 flex flex-col group/card"
        >
            <motion.div
                aria-hidden="true"
                style={{ background: spotlight }}
                className="pointer-events-none absolute inset-0 z-10 opacity-0 group-hover/card:opacity-100 transition-opacity duration-300"
            />
            <div
                onClick={() => onOpen(property)}
                className="relative h-48 bg-slate-200 overflow-hidden group cursor-pointer"
            >
                <img
                    src={getOptimizedImageUrl(property.images?.[0], 600, 400)}
                    alt={property.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500 ease-out"
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/65 via-slate-950/20 to-transparent" />
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 max-w-[78%]">
                    <StatusBadge status={property.status} />
                    <span className="bg-white/95 backdrop-blur-md text-sky-800 text-[10px] font-bold px-2 py-0.5 rounded-md shadow">
                        {property.gender === 'Any' ? 'Co-ed' : property.gender}
                    </span>
                    {isNewListing(property) && (
                        <span className="bg-gradient-to-r from-sky-600 to-blue-600 text-white text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md shadow">
                            New
                        </span>
                    )}
                </div>
                <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.85 }}
                    onClick={(e) => {
                        e.stopPropagation();
                        onToggleSave(property.id);
                    }}
                    aria-label={saved ? 'Remove from saved' : 'Save room'}
                    className={`absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 backdrop-blur flex items-center justify-center shadow-md ${focusRing}`}
                >
                    {saved && (
                        <motion.span
                            key={`ring-${property.id}`}
                            aria-hidden="true"
                            initial={{ scale: 0.9, opacity: 0.65 }}
                            animate={{ scale: 1.85, opacity: 0 }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            className="absolute inset-0 rounded-full border-2 border-rose-400 pointer-events-none"
                        />
                    )}
                    <motion.span
                        key={saved ? 'saved' : 'unsaved'}
                        initial={saved ? { scale: 0.8 } : { scale: 0.9 }}
                        animate={saved ? { scale: [0.8, 1.25, 1.0] } : { scale: 1 }}
                        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-center justify-center"
                    >
                        <Heart
                            className={`w-4 h-4 transition-colors duration-200 ${
                                saved ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
                            }`}
                        />
                    </motion.span>
                </motion.button>
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="bg-slate-950/70 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-lg border border-white/10 truncate">
                        {property.distance}
                    </span>
                    {property.images?.length > 1 && (
                        <span className="bg-slate-950/65 backdrop-blur-md text-white/90 text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0">
                            {property.images.length} photos
                        </span>
                    )}
                </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                    <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-xl font-extrabold bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent tabular-nums">
                            {formatINR(property.rent)}
                            <span className="text-xs font-normal text-slate-500 font-sans">/mo</span>
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                            {property.sharing}
                        </span>
                    </div>

                    <h3
                        onClick={() => onOpen(property)}
                        className="font-display font-bold text-slate-900 mt-2 line-clamp-1 cursor-pointer hover:text-sky-600 transition-colors"
                    >
                        {property.title}
                    </h3>
                    <p className="text-xs text-slate-500 flex items-center justify-between gap-2 mt-1">
                        <span className="flex items-center gap-1 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-sky-500/80 shrink-0" />
                            <span className="truncate">{property.hub}</span>
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                            Deposit: {formatINR(property.deposit)}
                        </span>
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                        {property.amenities?.some((a) => /meal|food|mess/i.test(a)) && (
                            <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md font-semibold">
                                Mess / Food Included
                            </span>
                        )}
                        {property.amenities
                            ?.filter((a) => !/meal|food|mess/i.test(a))
                            .slice(0, 3)
                            .map((a) => (
                                <span key={a} className="text-[11px] bg-slate-100/90 text-slate-600 px-2 py-0.5 rounded-md">
                                    {a}
                                </span>
                            ))}
                        {property.amenities?.length > 3 && (
                            <span className="text-[11px] text-slate-400 px-1 py-0.5">
                                +{property.amenities.length - 3}
                            </span>
                        )}
                    </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span
                        className={`text-xs font-semibold flex items-center gap-1.5 ${
                            property.availableBeds > 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                    >
                        <span
                            className={`w-1.5 h-1.5 rounded-full ${
                                property.availableBeds > 0 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                        />
                        {property.availableBeds > 0
                            ? `${property.availableBeds} ${property.availableBeds === 1 ? 'bed' : 'beds'} open`
                            : 'Fully booked'}
                    </span>
                    <div className="flex items-center gap-1.5">
                        {property.phone && (
                            <a
                                href={`https://wa.me/91${property.phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                                    `Hi! I'm interested in "${property.title}" (ID #${property.id}, ${property.sharing}, ${formatINR(property.rent)}/mo) on CampusNest.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-xl transition ${focusRing}`}
                            >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Enquire
                            </a>
                        )}
                        <motion.button
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => onOpen(property)}
                            className={`px-3 py-1.5 bg-gradient-to-r from-slate-900 to-blue-900 hover:from-blue-600 hover:to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-sm transition-all ${focusRing}`}
                        >
                            View Details
                        </motion.button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}

function FilterPanel({ filters, setFilters, onReset, activeCount }) {
    const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
    const toggleAmenity = (a) =>
        set({
            amenities: filters.amenities.includes(a)
                ? filters.amenities.filter((x) => x !== a)
                : [...filters.amenities, a]
        });

    const chip = (active) =>
        `px-3 py-1.5 rounded-lg text-xs font-medium transition ${focusRing} ${
            active
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/20'
                : 'bg-slate-100/90 text-slate-600 hover:bg-blue-50 hover:text-blue-700'
        }`;

    return (
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-blue-100/90 shadow-md shadow-blue-950/5 p-5 space-y-5 text-xs">
            <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-sky-600" /> Filters
                    {activeCount > 0 && (
                        <span className="bg-sky-600 text-white rounded-full px-1.5 py-0.5 text-[10px]">
                            {activeCount}
                        </span>
                    )}
                </h3>
                <button
                    onClick={onReset}
                    disabled={activeCount === 0}
                    className="text-sky-600 font-semibold disabled:text-slate-300 disabled:cursor-not-allowed"
                >
                    Clear all
                </button>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Campus hub</label>
                <select value={filters.hub} onChange={(e) => set({ hub: e.target.value })} className={inputCls}>
                    <option value="ALL">All campuses</option>
                    {HUBS.map((h) => (
                        <option key={h}>{h}</option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Property type</label>
                <div className="flex flex-wrap gap-1.5">
                    {['ALL', ...TYPES].map((t) => (
                        <button key={t} onClick={() => set({ type: t })} className={chip(filters.type === t)}>
                            {t === 'ALL' ? 'All' : t}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Suitable for</label>
                <div className="flex flex-wrap gap-1.5">
                    {['ALL', ...GENDERS].map((g) => (
                        <button key={g} onClick={() => set({ gender: g })} className={chip(filters.gender === g)}>
                            {g === 'ALL' ? 'Anyone' : g === 'Any' ? 'Co-ed' : g}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Listed by</label>
                <div className="flex flex-wrap gap-1.5">
                    {[
                        { label: 'Everyone', value: 'ALL' },
                        { label: 'Landlords', value: 'DIRECT' },
                        { label: 'Peer scouts', value: 'PEER' }
                    ].map((s) => (
                        <button key={s.value} onClick={() => set({ source: s.value })} className={chip(filters.source === s.value)}>
                            {s.label}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700">Max monthly rent</label>
                    <span className="font-bold text-sky-700">
                        {filters.maxRent >= MAX_RENT ? 'Any' : formatINR(filters.maxRent)}
                    </span>
                </div>
                <input
                    type="range"
                    min={3000}
                    max={MAX_RENT}
                    step={500}
                    value={filters.maxRent}
                    onChange={(e) => set({ maxRent: Number(e.target.value) })}
                    className="w-full accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                    <span>₹3,000</span>
                    <span>₹20,000+</span>
                </div>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Amenities</label>
                <div className="space-y-1.5">
                    {AMENITY_OPTIONS.map((a) => (
                        <label key={a} className="flex items-center gap-2 text-slate-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={filters.amenities.includes(a)}
                                onChange={() => toggleAmenity(a)}
                                className="accent-sky-600 w-3.5 h-3.5"
                            />
                            {a}
                        </label>
                    ))}
                </div>
            </div>

            <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer pt-3 border-t border-slate-100">
                <input
                    type="checkbox"
                    checked={filters.verifiedOnly}
                    onChange={(e) => set({ verifiedOnly: e.target.checked })}
                    className="accent-emerald-600 w-3.5 h-3.5"
                />
                <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verified listings only
                </span>
            </label>
        </div>
    );
}

function HowItWorks() {
    const steps = [
        {
            icon: Search,
            title: 'Search & filter',
            text: 'Filter by campus, rent, amenities and who listed the room. No brokers in between.'
        },
        {
            icon: ShieldCheck,
            title: 'Look for the Verified badge',
            text: 'Peer-found rooms are checked by our team before they earn the badge.'
        },
        {
            icon: Wallet,
            title: 'Hold it with ₹1,000',
            text: 'Reserve a bed for 48 hours while you visit. The token is refundable.'
        }
    ];
    const stepStyles = [
        'from-blue-500 to-cyan-500 shadow-blue-500/25',
        'from-emerald-500 to-teal-500 shadow-emerald-500/25',
        'from-indigo-500 to-violet-500 shadow-indigo-500/25'
    ];
    return (
        <FadeInView className="pt-6">
            <section>
                <h2 className="font-display text-xl font-bold text-slate-900">How CampusNest works</h2>
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                    {steps.map((s, i) => {
                        const Icon = s.icon;
                        return (
                            <motion.div
                                key={s.title}
                                initial={{ opacity: 0, y: 18 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{ duration: 0.5, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                                whileHover={{ y: -4 }}
                                className="bg-white/90 backdrop-blur-md border border-blue-100/90 rounded-2xl p-5 shadow-md shadow-blue-950/5 hover:shadow-lg hover:border-blue-300/80 transition-shadow"
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stepStyles[i]} text-white shadow-md flex items-center justify-center`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <span className="text-[11px] font-bold tracking-wider text-blue-600/80">STEP {i + 1}</span>
                                </div>
                                <h3 className="font-display mt-3 font-bold text-slate-900 text-sm">{s.title}</h3>
                                <p className="mt-1 text-xs text-slate-500 leading-relaxed">{s.text}</p>
                            </motion.div>
                        );
                    })}
                </div>
            </section>
        </FadeInView>
    );
}

const FAQS = [
    {
        q: 'Is there any brokerage fee on CampusNest?',
        a: 'Zero brokerage. Every room is listed directly by landlords or outgoing/current students, so you only pay the actual rent and refundable deposit.'
    },
    {
        q: 'How does the ₹1,000 refundable token hold work?',
        a: 'Reserving a bed locks availability for 48 hours while you visit the property and talk to the owner. If you decide not to move in, the hold expires automatically.'
    },
    {
        q: 'What does the Verified badge mean?',
        a: 'Peer-submitted listings are checked by our campus verification team to confirm the address, rent, and owner contact details before receiving the Verified badge.'
    }
];

function FaqSection() {
    const [openIdx, setOpenIdx] = useState(0);
    return (
        <FadeInView delay={0.05} className="pt-4">
            <section className="bg-white/90 backdrop-blur-md border border-blue-100/90 rounded-2xl p-6 shadow-md shadow-blue-950/5">
                <h2 className="font-display text-lg font-bold text-slate-900">Frequently asked questions</h2>
                <div className="mt-4 divide-y divide-slate-100">
                    {FAQS.map((item, i) => {
                        const open = openIdx === i;
                        return (
                            <div key={item.q} className="py-3 first:pt-0 last:pb-0">
                                <button
                                    type="button"
                                    onClick={() => setOpenIdx(open ? -1 : i)}
                                    aria-expanded={open}
                                    className={`w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-slate-800 hover:text-blue-700 transition-colors rounded-lg py-1 ${focusRing}`}
                                >
                                    <span>{item.q}</span>
                                    <motion.span
                                        animate={{ rotate: open ? 180 : 0 }}
                                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                                        className="text-slate-400 shrink-0"
                                    >
                                        <ChevronDown className="w-4 h-4" />
                                    </motion.span>
                                </button>
                                <AnimatePresence initial={false}>
                                    {open && (
                                        <motion.div
                                            key="faq-body"
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                            className="overflow-hidden"
                                        >
                                            <p className="pt-2 pb-1 text-xs text-slate-600 leading-relaxed">{item.a}</p>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })}
                </div>
            </section>
        </FadeInView>
    );
}

/* ------------------------------------------------------------------ */
/* Photo picker (uploads straight to Cloudinary)                       */
/* ------------------------------------------------------------------ */

function PhotoPicker({ photos, onPick, onRemove, error }) {
    const inputRef = React.useRef(null);
    const full = photos.length >= MAX_PHOTOS;

    return (
        <div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {photos.map((ph, i) => (
                    <div key={ph.id} className="relative aspect-square rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                        <img src={ph.preview} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                        {i === 0 && ph.status === 'done' && (
                            <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded">
                                Cover
                            </span>
                        )}
                        {ph.status === 'uploading' && (
                            <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                                <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
                            </div>
                        )}
                        {ph.status === 'error' && (
                            <div className="absolute inset-0 bg-red-50/90 flex items-center justify-center p-1 text-center">
                                <span className="text-[10px] text-red-700 leading-tight">{ph.error}</span>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => onRemove(ph.id)}
                            aria-label={`Remove photo ${i + 1}`}
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    </div>
                ))}

                {!full && (
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="aspect-square rounded-lg border-2 border-dashed border-slate-300 text-slate-500 hover:border-sky-400 hover:text-sky-600 hover:bg-sky-50/40 transition flex flex-col items-center justify-center gap-1"
                    >
                        <ImagePlus className="w-5 h-5" />
                        <span className="text-[10px] font-medium">Add photo</span>
                    </button>
                )}
            </div>

            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                data-testid="photo-input"
                className="hidden"
                onChange={(e) => {
                    onPick(Array.from(e.target.files || []));
                    e.target.value = ''; // allows re-picking the same file
                }}
            />
            <p className="text-[11px] text-slate-400 mt-1.5">
                Up to {MAX_PHOTOS} photos. The first is the cover. JPG, PNG or WebP.
            </p>
            {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Main app                                                            */
/* ------------------------------------------------------------------ */

export default function CampusNestApp() {
    const [activeTab, setActiveTab] = useState('explore');

    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [slowLoad, setSlowLoad] = useState(false);

    const [savedIds, setSavedIds] = useState(() => loadStored(localStorage, 'cn_saved', []));
    const [filters, setFilters] = useState(DEFAULT_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const [selectedProperty, setSelectedProperty] = useState(null);
    const [galleryIdx, setGalleryIdx] = useState(0);

    const [bookingProperty, setBookingProperty] = useState(null);
    const [bookingForm, setBookingForm] = useState({ name: '', phone: '' });
    const [bookingErrors, setBookingErrors] = useState({});
    const [bookingBusy, setBookingBusy] = useState(false);
    const [bookingResult, setBookingResult] = useState(null);

    const [listType, setListType] = useState('PEER');
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [photos, setPhotos] = useState([]);
    const photosRef = React.useRef([]);
    photosRef.current = photos;

    const [adminKey, setAdminKey] = useState(() => loadStored(sessionStorage, 'cn_admin_key', ''));
    const [adminUnlocked, setAdminUnlocked] = useState(false);
    const [adminInput, setAdminInput] = useState('');
    const [adminBusy, setAdminBusy] = useState(false);
    const [verifyingId, setVerifyingId] = useState(null);

    const [toast, setToast] = useState('');

    /* ----- data loading ----- */
    const loadProperties = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        const slowTimer = setTimeout(() => setSlowLoad(true), 2500);
        try {
            setProperties(await api.listProperties());
        } catch (err) {
            setLoadError(err.message || 'Could not load listings.');
        } finally {
            clearTimeout(slowTimer);
            setSlowLoad(false);
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProperties();
    }, [loadProperties]);

    useEffect(() => saveStored(localStorage, 'cn_saved', savedIds), [savedIds]);

    useEffect(() => {
        if (!toast) return undefined;
        const t = setTimeout(() => setToast(''), 3500);
        return () => clearTimeout(t);
    }, [toast]);

    // Re-check a remembered admin key once on load; forget it if the server rejects it.
    useEffect(() => {
        if (!adminKey) return;
        api.checkAdminKey(adminKey)
            .then(() => setAdminUnlocked(true))
            .catch((err) => {
                if (err instanceof ApiError && err.status === 403) {
                    setAdminKey('');
                    saveStored(sessionStorage, 'cn_admin_key', '');
                }
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const toggleSave = (id) => {
        const wasSaved = savedIds.includes(id);
        setSavedIds((prev) => (wasSaved ? prev.filter((x) => x !== id) : [...prev, id]));
        setToast(wasSaved ? 'Removed from saved rooms' : 'Saved to your shortlist');
    };

    /* ----- filtering / sorting (in the browser, instant) ----- */
    const filteredProperties = useMemo(() => {
        const q = filters.q.trim().toLowerCase();
        const list = properties.filter((p) => {
            if (q) {
                const haystack = [p.title, p.hub, p.distance, p.type, p.sharing, p.gender, ...p.amenities]
                    .join(' ')
                    .toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            if (filters.hub !== 'ALL' && p.hub !== filters.hub) return false;
            if (filters.type !== 'ALL' && p.type !== filters.type) return false;
            if (filters.gender !== 'ALL' && p.gender !== filters.gender && p.gender !== 'Any') return false;
            if (filters.source === 'DIRECT' && p.source !== 'DIRECT_LANDLORD') return false;
            if (filters.source === 'PEER' && p.source !== 'PEER_SCOUT') return false;
            if (filters.maxRent < MAX_RENT && p.rent > filters.maxRent) return false;
            if (filters.verifiedOnly && p.status !== 'VERIFIED') return false;
            if (filters.savedOnly && !savedIds.includes(p.id)) return false;
            if (filters.amenities.length && !filters.amenities.every((a) => p.amenities.includes(a)))
                return false;
            return true;
        });

        const sorted = [...list];
        if (filters.sort === 'rent_asc') sorted.sort((a, b) => a.rent - b.rent);
        else if (filters.sort === 'rent_desc') sorted.sort((a, b) => b.rent - a.rent);
        else if (filters.sort === 'distance') sorted.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
        else sorted.sort((a, b) => b.createdAt - a.createdAt);
        return sorted;
    }, [properties, filters, savedIds]);

    const activeFilterCount =
        (filters.hub !== 'ALL') +
        (filters.type !== 'ALL') +
        (filters.gender !== 'ALL') +
        (filters.source !== 'ALL') +
        (filters.maxRent < MAX_RENT) +
        (filters.amenities.length > 0) +
        filters.verifiedOnly +
        filters.savedOnly;

    const resetFilters = () => setFilters((f) => ({ ...DEFAULT_FILTERS, q: f.q, sort: f.sort }));

    const stats = useMemo(() => {
        const verified = properties.filter((p) => p.status === 'VERIFIED').length;
        const avgRent = properties.length
            ? Math.round(properties.reduce((sum, p) => sum + p.rent, 0) / properties.length)
            : 0;
        return { total: properties.length, verified, avgRent };
    }, [properties]);

    const pendingCount = properties.filter((p) => p.status === 'PENDING_VERIFICATION').length;
    const savedCount = savedIds.filter((id) => properties.some((p) => p.id === id)).length;

    /* ----- verification hub ----- */
    const lockAdmin = () => {
        setAdminKey('');
        setAdminUnlocked(false);
        saveStored(sessionStorage, 'cn_admin_key', '');
    };

    const unlockAdmin = async (e) => {
        e.preventDefault();
        const key = adminInput.trim();
        if (!key) return;
        setAdminBusy(true);
        try {
            await api.checkAdminKey(key);
            setAdminKey(key);
            setAdminUnlocked(true);
            setAdminInput('');
            saveStored(sessionStorage, 'cn_admin_key', key);
            setToast('Admin tools unlocked.');
        } catch (err) {
            setToast(err.message || 'Could not verify the admin key.');
        } finally {
            setAdminBusy(false);
        }
    };

    const handleVerify = async (id) => {
        setVerifyingId(id);
        try {
            const updated = await api.verifyProperty(id, adminKey);
            setProperties((prev) => prev.map((p) => (p.id === id ? updated : p)));
            setToast(
                updated.bountyStatus === 'CREDITED'
                    ? 'Listing verified. ₹500 scout bounty released.'
                    : 'Listing verified.'
            );
        } catch (err) {
            if (err instanceof ApiError && err.status === 403) lockAdmin();
            setToast(err.message || 'Could not verify this listing.');
        } finally {
            setVerifyingId(null);
        }
    };

    /* ----- booking ----- */
    const openProperty = (p) => {
        setGalleryIdx(0);
        setSelectedProperty(p);
    };

    const startBooking = (p) => {
        setBookingProperty(p);
        setBookingForm({ name: '', phone: '' });
        setBookingErrors({});
        setBookingResult(null);
        setSelectedProperty(null);
    };

    const closeBooking = () => {
        setBookingProperty(null);
        setBookingResult(null);
        setBookingErrors({});
    };

    const confirmBooking = async () => {
        const errs = {};
        if (bookingForm.name.trim().length < 2) errs.name = 'Enter your name.';
        if (!PHONE_RE.test(bookingForm.phone.trim())) errs.phone = 'Enter a valid 10-digit mobile number.';
        setBookingErrors(errs);
        if (Object.keys(errs).length) return;

        setBookingBusy(true);
        try {
            const res = await api.reserve({
                propertyId: bookingProperty.id,
                studentName: bookingForm.name.trim(),
                studentPhone: bookingForm.phone.trim()
            });
            setProperties((prev) => prev.map((p) => (p.id === res.property.id ? res.property : p)));
            setBookingResult(res);
        } catch (err) {
            setBookingErrors({ form: err.message || 'Could not reserve this bed.' });
        } finally {
            setBookingBusy(false);
        }
    };

    /* ----- listing form ----- */
    const setField = (patch) => {
        setFormData((f) => ({ ...f, ...patch }));
        setErrors((e) => {
            const next = { ...e };
            Object.keys(patch).forEach((k) => delete next[k]);
            return next;
        });
    };

    /* ----- photos ----- */
    const addPhotos = async (files) => {
        const room = MAX_PHOTOS - photosRef.current.length;
        if (room <= 0) return;
        if (files.length > room) setToast(`Only ${MAX_PHOTOS} photos allowed. Extra files were skipped.`);

        for (const file of files.slice(0, room)) {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const preview = URL.createObjectURL(file);
            setPhotos((prev) => [...prev, { id, preview, url: '', status: 'uploading', error: '' }]);
            try {
                const blob = await prepareImage(file);
                const url = await uploadImage(blob);
                setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, url, status: 'done' } : p)));
            } catch (err) {
                const message = err?.message || 'Upload failed.';
                setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'error', error: message } : p)));
            }
        }
    };

    const removePhoto = (id) => {
        setPhotos((prev) => {
            const gone = prev.find((p) => p.id === id);
            if (gone) URL.revokeObjectURL(gone.preview);
            return prev.filter((p) => p.id !== id);
        });
    };

    const validate = () => {
        const e = {};
        if (formData.title.trim().length < 5) e.title = 'Enter a title of at least 5 characters.';
        if (!(Number(formData.rent) > 0)) e.rent = 'Enter a rent greater than 0.';
        if (formData.deposit === '' || Number(formData.deposit) < 0) e.deposit = 'Enter a deposit (0 if none).';
        if (formData.distanceKm === '' || Number(formData.distanceKm) < 0) e.distanceKm = 'Enter distance in km.';
        if (!PHONE_RE.test(formData.phone.trim())) e.phone = 'Enter a valid 10-digit Indian mobile number.';
        if (!formData.submitterName.trim()) e.submitterName = 'Enter your name.';
        if (formData.imageUrl.trim() && !URL_RE.test(formData.imageUrl.trim()))
            e.imageUrl = 'Image link must start with http:// or https://';
        if (Number(formData.availableBeds) < 1) e.availableBeds = 'At least 1 bed must be open.';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleCreateListing = async (ev) => {
        ev.preventDefault();
        if (submitting) return;
        if (!validate()) {
            setToast('Please fix the highlighted fields.');
            return;
        }
        if (photos.some((p) => p.status === 'uploading')) {
            setToast('Photos are still uploading. Please wait a moment.');
            return;
        }
        if (photos.some((p) => p.status === 'error')) {
            setToast('Remove the photos that failed, or try uploading them again.');
            return;
        }
        const isLandlord = listType === 'LANDLORD';
        const body = {
            title: formData.title.trim(),
            type: formData.type,
            source: isLandlord ? 'DIRECT_LANDLORD' : 'PEER_SCOUT',
            submitterRole: isLandlord ? 'Direct Landlord' : formData.role,
            submitterName: formData.submitterName.trim(),
            hub: formData.hub,
            distanceKm: Number(formData.distanceKm),
            rent: Number(formData.rent),
            deposit: Number(formData.deposit),
            sharing: formData.sharing,
            gender: formData.gender,
            availableBeds: Number(formData.availableBeds),
            amenities: formData.amenities,
            rules: formData.rules
                .split('\n')
                .map((r) => r.trim())
                .filter(Boolean),
            images: uploadConfigured
                ? photos.filter((p) => p.status === 'done').map((p) => p.url)
                : formData.imageUrl.trim()
                    ? [formData.imageUrl.trim()]
                    : [],
            phone: formData.phone.trim(),
            landlordName: formData.landlordName.trim()
        };

        setSubmitting(true);
        try {
            const created = await api.createProperty(body);
            setProperties((prev) => [created, ...prev]);
            setFormData(EMPTY_FORM);
            photos.forEach((p) => URL.revokeObjectURL(p.preview));
            setPhotos([]);
            setErrors({});
            setFilters(DEFAULT_FILTERS);
            setActiveTab('explore');
            setToast('Listing submitted. It shows as Pending until our team verifies it.');
        } catch (err) {
            if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
                const mapped = {};
                Object.entries(err.fieldErrors).forEach(([key, msg]) => {
                    mapped[key.startsWith('images') ? 'imageUrl' : key] = msg;
                });
                setErrors(mapped);
            }
            setToast(err.message || 'Could not submit the listing.');
        } finally {
            setSubmitting(false);
        }
    };

    const navBtn = (tab) =>
        `relative px-3 py-2 rounded-lg text-sm font-medium transition-colors ${focusRing} ${
            activeTab === tab ? 'text-sky-700' : 'text-slate-600 hover:text-slate-900'
        }`;

    const showSkeleton = loading && properties.length === 0;
    const showLoadError = !loading && loadError && properties.length === 0;

    const { scrollY, scrollYProgress } = useScroll();
    const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 28, restDelta: 0.001 });
    const [scrolled, setScrolled] = useState(false);
    useMotionValueEvent(scrollY, 'change', (latest) => {
        setScrolled(latest > 50);
    });

    const searchPlaceholder = useTypewriterPlaceholder(
        [
            'Search hostels near campus...',
            'Find 2-sharing PGs...',
            'Budget rooms under ₹8,000...',
            'Search "IIT Hyderabad" or "Girls PG"...'
        ],
        !filters.q
    );

    const heroX = useMotionValue(300);
    const heroY = useMotionValue(150);
    const heroGlow = useMotionTemplate`radial-gradient(420px circle at ${heroX}px ${heroY}px, rgba(56, 189, 248, 0.28), transparent 75%)`;

    return (
        <MotionConfig reducedMotion="user">
        <div className="cn-root relative min-h-screen text-slate-800 flex flex-col overflow-x-hidden">
            <style>{GLOBAL_CSS}</style>

            {/* ---------------- Ambient Background Motion ---------------- */}
            <div
                aria-hidden="true"
                className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-gradient-to-br from-blue-100/90 via-indigo-50/90 to-cyan-100/85"
            >
                {/* Gently drifting architectural dot matrix */}
                <motion.div
                    animate={{ backgroundPosition: ['0px 0px', '56px 56px'] }}
                    transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0 opacity-75"
                    style={{
                        backgroundImage: 'radial-gradient(rgba(37, 99, 235, 0.18) 1.25px, transparent 1.25px)',
                        backgroundSize: '28px 28px'
                    }}
                />

                {/* Sweeping aurora gradient blobs */}
                <motion.div
                    animate={{ x: [0, 90, -45, 0], y: [0, -55, 45, 0], scale: [1, 1.16, 0.92, 1] }}
                    transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute -top-28 -left-24 w-[32rem] h-[32rem] rounded-full bg-gradient-to-tr from-blue-400/45 to-cyan-300/45 blur-3xl"
                />
                <motion.div
                    animate={{ x: [0, -95, 50, 0], y: [0, 60, -40, 0], scale: [1, 1.18, 0.9, 1] }}
                    transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
                    className="absolute top-1/4 -right-28 w-[34rem] h-[34rem] rounded-full bg-gradient-to-bl from-indigo-400/40 to-sky-300/45 blur-3xl"
                />
                <motion.div
                    animate={{ x: [0, 65, -65, 0], y: [0, -50, 45, 0], scale: [1, 1.14, 0.94, 1] }}
                    transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut', delay: 2.5 }}
                    className="absolute -bottom-32 left-1/4 w-[30rem] h-[30rem] rounded-full bg-gradient-to-tr from-teal-300/40 to-blue-400/40 blur-3xl"
                />

                {/* Ambient floating bokeh particles */}
                {[
                    { left: '6%', top: '78%', size: 'w-3 h-3', color: 'bg-blue-400/45', dur: 11, delay: 0 },
                    { left: '16%', top: '86%', size: 'w-4 h-4', color: 'bg-cyan-400/40', dur: 14, delay: 1.5 },
                    { left: '28%', top: '82%', size: 'w-2.5 h-2.5', color: 'bg-indigo-400/45', dur: 12, delay: 3 },
                    { left: '46%', top: '88%', size: 'w-3.5 h-3.5', color: 'bg-sky-400/45', dur: 15, delay: 0.8 },
                    { left: '64%', top: '84%', size: 'w-3 h-3', color: 'bg-blue-500/35', dur: 13, delay: 2.2 },
                    { left: '78%', top: '80%', size: 'w-4 h-4', color: 'bg-cyan-400/45', dur: 16, delay: 1 },
                    { left: '89%', top: '87%', size: 'w-2.5 h-2.5', color: 'bg-indigo-400/40', dur: 11.5, delay: 3.5 },
                    { left: '94%', top: '72%', size: 'w-3 h-3', color: 'bg-sky-500/35', dur: 14.5, delay: 2 }
                ].map((p, i) => (
                    <motion.span
                        key={i}
                        style={{ left: p.left, top: p.top }}
                        animate={{
                            y: [0, -320, -640],
                            x: [0, i % 2 === 0 ? 22 : -22, 0],
                            opacity: [0, 0.85, 0],
                            scale: [0.7, 1.15, 0.8]
                        }}
                        transition={{
                            duration: p.dur,
                            repeat: Infinity,
                            ease: 'easeInOut',
                            delay: p.delay
                        }}
                        className={`absolute rounded-full ${p.size} ${p.color} shadow-sm`}
                    />
                ))}

                {/* Floating geometric glass accents */}
                <motion.div
                    animate={{ y: [0, -28, 0], rotate: [0, 180, 360] }}
                    transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                    className="absolute top-28 left-[5%] w-20 h-20 rounded-2xl border-2 border-blue-400/35 bg-white/20 backdrop-blur-[2px]"
                />
                <motion.div
                    animate={{ y: [0, 32, 0], rotate: [360, 180, 0] }}
                    transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
                    className="absolute top-[52%] right-[4%] w-24 h-24 rounded-full border-2 border-indigo-400/35 bg-cyan-200/20"
                />
                <motion.div
                    animate={{ y: [0, -22, 0], x: [0, 18, 0], rotate: [0, -90, 0] }}
                    transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute bottom-24 left-[12%] w-14 h-14 rounded-xl border-2 border-cyan-500/35 bg-blue-200/20"
                />
            </div>

            {/* ---------------- Header ---------------- */}
            <header
                className={`sticky top-0 z-30 transition-all duration-300 ${
                    scrolled
                        ? 'bg-white/85 backdrop-blur-xl border-b border-blue-200/80 shadow-md shadow-blue-900/5'
                        : 'bg-white/60 backdrop-blur-md border-b border-transparent'
                }`}
            >
                <motion.div
                    style={{ scaleX }}
                    className="absolute top-0 left-0 right-0 h-[3px] origin-left bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600 z-40"
                />
                <div
                    className={`max-w-7xl mx-auto px-4 flex items-center justify-between gap-2 transition-[height] duration-300 ${
                        scrolled ? 'h-14' : 'h-16'
                    }`}
                >
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        className={`flex items-center gap-2.5 shrink-0 rounded-xl ${focusRing}`}
                        onClick={() => setActiveTab('explore')}
                        aria-label="CampusNest home"
                    >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-blue-500/30">
                            <Building2 className="w-5 h-5" />
                        </div>
                        <div className="text-left">
                            <span className="font-display font-extrabold text-xl text-slate-900 tracking-tight">
                                Campus<span className="text-sky-600">Nest</span>
                            </span>
                            <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold px-2 py-0.5 bg-sky-50 text-sky-700 border border-sky-100 rounded-full">
                                India
                            </span>
                        </div>
                    </motion.button>

                    <nav className="flex items-center gap-1 overflow-x-auto py-1">
                        <button onClick={() => setActiveTab('explore')} className={navBtn('explore')}>
                            {activeTab === 'explore' && (
                                <motion.span
                                    layoutId="cn-nav-pill"
                                    transition={SPRING}
                                    className="absolute inset-0 bg-sky-50 border border-sky-100/80 rounded-lg -z-10"
                                />
                            )}
                            <span className="hidden sm:inline">Explore PGs & Flats</span>
                            <span className="sm:hidden">Explore</span>
                        </button>
                        <button
                            onClick={() => {
                                setFilters({ ...DEFAULT_FILTERS, savedOnly: true });
                                setActiveTab('explore');
                            }}
                            className={`px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100/80 transition flex items-center gap-1.5 ${focusRing}`}
                        >
                            <Heart className={`w-4 h-4 ${savedCount > 0 ? 'fill-rose-500 text-rose-500' : 'text-rose-500'}`} />
                            <span className="hidden sm:inline">Saved</span>
                            {savedCount > 0 && (
                                <motion.span
                                    key={savedCount}
                                    initial={{ scale: 0.7 }}
                                    animate={{ scale: 1 }}
                                    className="text-[10px] bg-rose-100 text-rose-700 rounded-full px-1.5 py-0.5 font-semibold tabular-nums"
                                >
                                    {savedCount}
                                </motion.span>
                            )}
                        </button>
                        <button onClick={() => setActiveTab('services')} className={navBtn('services')}>
                            {activeTab === 'services' && (
                                <motion.span
                                    layoutId="cn-nav-pill"
                                    transition={SPRING}
                                    className="absolute inset-0 bg-sky-50 border border-sky-100/80 rounded-lg -z-10"
                                />
                            )}
                            Services
                        </button>
                        <button onClick={() => setActiveTab('verify')} className={`${navBtn('verify')} whitespace-nowrap`}>
                            {activeTab === 'verify' && (
                                <motion.span
                                    layoutId="cn-nav-pill"
                                    transition={SPRING}
                                    className="absolute inset-0 bg-sky-50 border border-sky-100/80 rounded-lg -z-10"
                                />
                            )}
                            <span className="hidden sm:inline">Verification Hub</span>
                            <span className="sm:hidden">Verify</span>
                            {pendingCount > 0 && (
                                <span className="ml-1.5 w-2 h-2 rounded-full bg-amber-500 inline-block animate-pulse" />
                            )}
                        </button>
                        <motion.button
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => setActiveTab('list')}
                            className={`ml-1 flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white rounded-xl text-sm font-semibold shadow-md shadow-sky-500/20 transition whitespace-nowrap ${focusRing}`}
                        >
                            <PlusCircle className="w-4 h-4" />
                            <span className="hidden sm:inline">List a Room</span>
                            <span className="sm:hidden">List</span>
                        </motion.button>
                    </nav>
                </div>
            </header>

            <main className="relative z-10 flex-1 max-w-7xl mx-auto w-full px-4 py-6">
                {/* ---------------- Explore ---------------- */}
                {activeTab === 'explore' && (
                    <div className="space-y-6">
                        <motion.div
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                            onMouseMove={(e) => {
                                const r = e.currentTarget.getBoundingClientRect();
                                heroX.set(e.clientX - r.left);
                                heroY.set(e.clientY - r.top);
                            }}
                            className="bg-gradient-to-br from-slate-900 via-blue-800 to-indigo-700 rounded-3xl p-6 sm:p-10 text-white shadow-2xl shadow-blue-900/25 relative overflow-hidden border border-white/20"
                        >
                            <motion.div
                                aria-hidden="true"
                                style={{ background: heroGlow }}
                                className="absolute inset-0 pointer-events-none"
                            />
                            <div
                                className="absolute inset-0 opacity-45"
                                style={{
                                    backgroundImage: 'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
                                    backgroundSize: '22px 22px'
                                }}
                            />
                            <motion.div
                                animate={{ scale: [1, 1.15, 1], opacity: [0.35, 0.55, 0.35] }}
                                transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                                className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-cyan-400/30 blur-3xl pointer-events-none"
                            />
                            <motion.div
                                animate={{ scale: [1, 1.18, 1], opacity: [0.28, 0.45, 0.28] }}
                                transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
                                className="absolute right-24 -bottom-24 w-64 h-64 rounded-full bg-indigo-400/35 blur-3xl pointer-events-none"
                            />
                            <motion.div
                                animate={{ rotate: [0, 360] }}
                                transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
                                className="hidden sm:block absolute right-10 top-10 w-32 h-32 rounded-3xl border border-white/15 bg-white/5 pointer-events-none"
                            />
                            <div className="max-w-2xl relative z-10">
                                <motion.div
                                    animate={{ y: [0, -6, 0] }}
                                    transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                                    className="inline-block"
                                >
                                    <span className="inline-flex items-center gap-1.5 text-[11px] uppercase font-bold tracking-wider px-3 py-1 bg-white/15 border border-white/25 backdrop-blur-md rounded-full text-sky-100 shadow-sm">
                                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                        Zero Brokerage • Direct & Peer Sourced
                                    </span>
                                </motion.div>
                                <motion.h1
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                                    className="font-display text-3xl sm:text-5xl font-extrabold mt-4 leading-[1.12] tracking-tight drop-shadow-sm"
                                >
                                    Find verified student housing{' '}
                                    <span className="bg-gradient-to-r from-white via-sky-100 to-cyan-100 bg-clip-text text-transparent">
                                        near your campus
                                    </span>
                                </motion.h1>
                                <motion.p
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.15, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                                    className="text-sky-50 mt-3 text-sm sm:text-base max-w-xl leading-relaxed"
                                >
                                    Rooms submitted directly by landlords, seniors, and peers with transparent pricing and
                                    ₹1,000 refundable token reservations.
                                </motion.p>

                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                                    className="mt-6 flex items-center bg-white/95 backdrop-blur rounded-2xl shadow-xl shadow-blue-900/15 overflow-hidden focus-within:ring-4 focus-within:ring-white/40 transition-shadow"
                                >
                                    <Search className="w-4 h-4 text-sky-500 ml-4 shrink-0" />
                                    <input
                                        type="text"
                                        value={filters.q}
                                        onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                                        placeholder={searchPlaceholder}
                                        aria-label="Search listings"
                                        className="flex-1 px-3 py-3.5 text-sm text-slate-800 bg-transparent outline-none placeholder:text-slate-400"
                                    />
                                    {filters.q && (
                                        <button
                                            onClick={() => setFilters((f) => ({ ...f, q: '' }))}
                                            aria-label="Clear search"
                                            className="px-3 text-slate-400 hover:text-slate-600 transition"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </motion.div>

                                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] text-sky-200/80 mr-1">Quick hubs:</span>
                                    {HUBS.map((hub) => {
                                        const active = filters.hub === hub;
                                        return (
                                            <motion.button
                                                key={hub}
                                                whileTap={{ scale: 0.95 }}
                                                onClick={() =>
                                                    setFilters((f) => ({ ...f, hub: active ? 'ALL' : hub }))
                                                }
                                                className={`text-[11px] px-2.5 py-1 rounded-full border transition ${
                                                    active
                                                        ? 'bg-white text-sky-900 border-white font-semibold shadow-sm'
                                                        : 'bg-white/10 text-sky-100 border-white/15 hover:bg-white/20'
                                                }`}
                                            >
                                                {hub.split(' (')[0]}
                                            </motion.button>
                                        );
                                    })}
                                </div>

                                {stats.total > 0 && (
                                    <div className="mt-6 grid grid-cols-3 gap-3 max-w-md">
                                        {[
                                            { label: 'Listings', value: stats.total },
                                            { label: 'Verified', value: stats.verified },
                                            { label: 'Avg rent', value: stats.avgRent, format: formatINR }
                                        ].map((s, idx) => (
                                            <motion.div
                                                key={s.label}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                whileHover={{ y: -2, backgroundColor: 'rgba(255,255,255,0.16)' }}
                                                transition={{ delay: 0.28 + idx * 0.06, duration: 0.35 }}
                                                className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md px-3.5 py-3 transition-colors"
                                            >
                                                <div className="font-display text-lg sm:text-xl font-extrabold leading-none tabular-nums">
                                                    <AnimatedCounter value={s.value} format={s.format} />
                                                </div>
                                                <div className="text-[11px] text-sky-200 mt-1.5">{s.label}</div>
                                            </motion.div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="hidden lg:flex flex-col gap-3 items-end justify-center absolute right-10 bottom-10 z-10 pointer-events-none">
                                {[
                                    { text: 'Verified Listings ✓', delay: 0, dur: 3.4 },
                                    { text: 'Near Campus', delay: 0.7, dur: 3.8 },
                                    { text: 'Student Rated ★', delay: 1.3, dur: 3.2 }
                                ].map((badge) => (
                                    <motion.div
                                        key={badge.text}
                                        animate={{ y: [0, -6, 0] }}
                                        transition={{
                                            duration: badge.dur,
                                            repeat: Infinity,
                                            ease: 'easeInOut',
                                            delay: badge.delay
                                        }}
                                        className="px-4 py-2 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 text-xs font-semibold text-white shadow-lg"
                                    >
                                        {badge.text}
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>

                        <div className="grid lg:grid-cols-[280px_1fr] gap-6 items-start">
                            <aside className="lg:sticky lg:top-20">
                                <button
                                    onClick={() => setShowFilters((s) => !s)}
                                    className={`lg:hidden w-full mb-3 flex items-center justify-center gap-2 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold shadow-sm ${focusRing}`}
                                >
                                    <SlidersHorizontal className="w-4 h-4 text-sky-600" />
                                    {showFilters ? 'Hide filters' : 'Show filters'}
                                    {activeFilterCount > 0 && (
                                        <span className="bg-sky-600 text-white rounded-full px-1.5 py-0.5 text-[10px]">
                                            {activeFilterCount}
                                        </span>
                                    )}
                                </button>
                                <div className={`${showFilters ? 'block' : 'hidden'} lg:block`}>
                                    <FilterPanel
                                        filters={filters}
                                        setFilters={setFilters}
                                        onReset={resetFilters}
                                        activeCount={activeFilterCount}
                                    />
                                </div>
                            </aside>

                            <section className="space-y-4 min-w-0">
                                {/* Animated category filter tabs */}
                                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white/80 backdrop-blur-md border border-blue-100/90 rounded-xl shadow-sm">
                                    {[
                                        { value: 'ALL', label: 'All Stays' },
                                        ...TYPES.map((t) => ({ value: t, label: t }))
                                    ].map((cat) => {
                                        const active = filters.type === cat.value;
                                        return (
                                            <button
                                                key={cat.value}
                                                type="button"
                                                onClick={() => setFilters((f) => ({ ...f, type: cat.value }))}
                                                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${focusRing} ${
                                                    active ? 'text-white' : 'text-slate-600 hover:text-blue-700'
                                                }`}
                                            >
                                                {active && (
                                                    <motion.span
                                                        layoutId="cn-category-pill"
                                                        transition={SPRING}
                                                        className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg shadow-sm -z-10"
                                                    />
                                                )}
                                                {cat.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-sm text-slate-600 flex items-center gap-2">
                                        {loading && properties.length > 0 ? (
                                            <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                                        ) : null}
                                        <span>
                                            <span className="font-bold text-slate-900">{filteredProperties.length}</span>{' '}
                                            {filteredProperties.length === 1 ? 'room' : 'rooms'} found
                                            {filters.savedOnly && (
                                                <span className="text-rose-600 font-semibold"> • saved only</span>
                                            )}
                                        </span>
                                        <button
                                            onClick={loadProperties}
                                            aria-label="Refresh listings"
                                            title="Refresh listings"
                                            className={`p-1 rounded text-slate-400 hover:text-sky-600 ${focusRing}`}
                                        >
                                            <RefreshCw className="w-3.5 h-3.5" />
                                        </button>
                                    </p>
                                    <div className="flex items-center gap-2 text-xs">
                                        <label className="font-semibold text-slate-600">Sort by</label>
                                        <select
                                            value={filters.sort}
                                            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}
                                            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs outline-none focus:ring-2 focus:ring-sky-500/40"
                                        >
                                            {SORTS.map((s) => (
                                                <option key={s.value} value={s.value}>
                                                    {s.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {filters.savedOnly && (
                                    <button
                                        onClick={() => setFilters((f) => ({ ...f, savedOnly: false }))}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-full"
                                    >
                                        <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                                        Showing saved rooms
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}

                                {showSkeleton && (
                                    <>
                                        {slowLoad && (
                                            <div className="flex items-start gap-3 bg-sky-50 border border-sky-100 text-sky-800 text-xs rounded-xl p-3">
                                                <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5" />
                                                <p>
                                                    Waking up the CampusNest database — your listings will appear in a
                                                    moment...
                                                </p>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                            {[0, 1, 2, 3, 4, 5].map((i) => (
                                                <SkeletonCard key={i} />
                                            ))}
                                        </div>
                                    </>
                                )}

                                {showLoadError && (
                                    <div className="bg-white border border-red-200 rounded-2xl p-8 text-center">
                                        <AlertTriangle className="w-10 h-10 text-red-400 mx-auto" />
                                        <h3 className="mt-3 font-bold text-slate-900">Could not load listings</h3>
                                        <p className="text-xs text-slate-500 mt-1">{loadError}</p>
                                        <button
                                            onClick={loadProperties}
                                            className={`mt-4 px-4 py-2 bg-sky-600 text-white rounded-lg text-xs font-semibold hover:bg-sky-700 transition ${focusRing}`}
                                        >
                                            Try again
                                        </button>
                                    </div>
                                )}

                                {!showSkeleton && !showLoadError && filteredProperties.length > 0 && (
                                    <motion.div layout className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                        <AnimatePresence mode="popLayout">
                                            {filteredProperties.map((property, index) => (
                                                <PropertyCard
                                                    key={property.id}
                                                    index={index}
                                                    property={property}
                                                    saved={savedIds.includes(property.id)}
                                                    onToggleSave={toggleSave}
                                                    onOpen={openProperty}
                                                />
                                            ))}
                                        </AnimatePresence>
                                    </motion.div>
                                )}

                                {!showSkeleton && !showLoadError && filteredProperties.length === 0 && (
                                    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
                                        <SearchX className="w-10 h-10 text-slate-300 mx-auto" />
                                        <h3 className="mt-3 font-bold text-slate-900">
                                            {properties.length === 0 ? 'No listings yet' : 'No rooms match these filters'}
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-1">
                                            {properties.length === 0
                                                ? 'Be the first to list a room near your campus.'
                                                : 'Try raising the rent limit, removing amenities, or clearing the search.'}
                                        </p>
                                        <button
                                            onClick={() =>
                                                properties.length === 0 ? setActiveTab('list') : setFilters(DEFAULT_FILTERS)
                                            }
                                            className={`mt-4 px-4 py-2 bg-sky-600 text-white rounded-lg text-xs font-semibold hover:bg-sky-700 transition ${focusRing}`}
                                        >
                                            {properties.length === 0 ? 'List a room' : 'Reset everything'}
                                        </button>
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Campus & trust infinite marquee (pauses on hover) */}
                        <div className="cn-marquee-wrap overflow-hidden rounded-2xl bg-white/80 backdrop-blur-md border border-blue-100/90 py-3 shadow-sm">
                            <div className="cn-marquee-track gap-3 px-3">
                                {[
                                    'IIT Hyderabad (Kandi)',
                                    'DU North Campus (Delhi)',
                                    'Christ University (Bangalore)',
                                    'IIT Bombay (Powai)',
                                    'Zero Brokerage',
                                    '48h Refundable Hold',
                                    'Peer-Scouted Rooms',
                                    'IIT Hyderabad (Kandi)',
                                    'DU North Campus (Delhi)',
                                    'Christ University (Bangalore)',
                                    'IIT Bombay (Powai)',
                                    'Zero Brokerage',
                                    '48h Refundable Hold',
                                    'Peer-Scouted Rooms'
                                ].map((item, idx) => (
                                    <span
                                        key={`${item}-${idx}`}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50/90 border border-blue-100 text-xs font-semibold text-blue-800 whitespace-nowrap"
                                    >
                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                        {item}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <HowItWorks />
                        <FaqSection />
                    </div>
                )}

                {/* ---------------- Services ---------------- */}
                {activeTab === 'services' && (
                    <div className="space-y-6">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">Essential Student Services</h2>
                            <p className="text-sm text-slate-500">
                                On-demand meal subscriptions, laundry, and campus mobility. Partner sign-ups are coming soon.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {CAMPUS_SERVICES.map((srv, idx) => {
                                const IconComponent = srv.icon;
                                return (
                                    <motion.div
                                        key={srv.id}
                                        initial={{ opacity: 0, y: 18 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        viewport={{ once: true, amount: 0.2 }}
                                        transition={{ duration: 0.45, delay: idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
                                        whileHover={{ y: -4 }}
                                        className="bg-white/90 backdrop-blur-md p-6 rounded-2xl border border-blue-100/90 shadow-md shadow-blue-950/5 flex flex-col justify-between hover:shadow-lg transition-shadow"
                                    >
                                        <div>
                                            <div className="flex items-start justify-between">
                                                <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
                                                    <IconComponent className="w-6 h-6" />
                                                </div>
                                                <span className="text-[10px] font-semibold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full">
                                                    {srv.tag}
                                                </span>
                                            </div>
                                            <span className="text-[11px] font-semibold text-sky-600 uppercase tracking-wider">
                                                {srv.category}
                                            </span>
                                            <h3 className="font-bold text-base text-slate-900 mt-1">{srv.name}</h3>
                                            <p className="text-xs text-slate-600 mt-2 leading-relaxed">{srv.description}</p>
                                        </div>

                                        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                                            <span className="font-bold text-sm text-slate-900">{srv.price}</span>
                                            <button
                                                onClick={() => setToast(`Thanks! We will notify you when ${srv.name} opens sign-ups.`)}
                                                className={`px-3 py-1.5 bg-sky-600 text-white rounded-lg text-xs font-medium hover:bg-sky-700 transition ${focusRing}`}
                                            >
                                                Notify me
                                            </button>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ---------------- Verification hub ---------------- */}
                {activeTab === 'verify' && (
                    <div className="space-y-6">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">Verification & Landlord Claims Hub</h2>
                            <p className="text-sm text-slate-500">
                                Review listings, confirm owner details, and release ₹500 scout bounties.
                            </p>
                        </div>

                        <div className="grid grid-cols-3 gap-3 max-w-lg">
                            {[
                                { label: 'Pending', value: pendingCount, cls: 'text-amber-700 bg-amber-50' },
                                {
                                    label: 'Verified',
                                    value: properties.filter((p) => p.status === 'VERIFIED').length,
                                    cls: 'text-emerald-700 bg-emerald-50'
                                },
                                { label: 'Total', value: properties.length, cls: 'text-sky-700 bg-sky-50' }
                            ].map((s) => (
                                <div key={s.label} className={`rounded-xl p-3 ${s.cls}`}>
                                    <div className="text-2xl font-extrabold">{s.value}</div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wide">{s.label}</div>
                                </div>
                            ))}
                        </div>

                        {adminUnlocked ? (
                            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-800">
                                <span className="flex items-center gap-2 font-semibold">
                                    <KeyRound className="w-4 h-4" /> Admin tools unlocked for this browser session
                                </span>
                                <button onClick={lockAdmin} className="font-semibold underline underline-offset-2">
                                    Lock
                                </button>
                            </div>
                        ) : (
                            <form
                                onSubmit={unlockAdmin}
                                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-end gap-3 max-w-xl"
                            >
                                <div className="flex-1">
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Admin key
                                    </label>
                                    <input
                                        type="password"
                                        autoComplete="off"
                                        value={adminInput}
                                        onChange={(e) => setAdminInput(e.target.value)}
                                        placeholder="Enter the key to verify listings"
                                        className={inputCls}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={adminBusy || !adminInput.trim()}
                                    className={`px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50 flex items-center justify-center gap-1.5 ${focusRing}`}
                                >
                                    {adminBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                                    Unlock
                                </button>
                            </form>
                        )}

                        <div className="space-y-4">
                            {properties.length === 0 && (
                                <p className="text-sm text-slate-500">No listings yet.</p>
                            )}
                            {properties
                                .filter((p) => p.status === 'PENDING_VERIFICATION' || p.source === 'PEER_SCOUT')
                                .map((item) => (
                                    <div
                                        key={item.id}
                                        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="font-semibold text-slate-900">{item.title}</h3>
                                                {item.status === 'VERIFIED' ? (
                                                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                                        Verified
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800">
                                                        Pending Verification
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500">
                                                Submitted by:{' '}
                                                <span className="font-medium text-slate-700">{item.submitterName}</span> (
                                                {item.submitterRole})
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Owner Contact:{' '}
                                                <span className="font-medium text-slate-700">
                                                    {item.landlordName ? `${item.landlordName} • ` : ''}
                                                    {item.phone}
                                                </span>
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-3 w-full sm:w-auto">
                                            {item.status === 'PENDING_VERIFICATION' ? (
                                                <button
                                                    onClick={() => handleVerify(item.id)}
                                                    disabled={!adminUnlocked || verifyingId === item.id}
                                                    title={adminUnlocked ? '' : 'Enter the admin key above to enable'}
                                                    className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                                                >
                                                    {verifyingId === item.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <UserCheck className="w-4 h-4" />
                                                    )}
                                                    <span>
                                                        {item.source === 'PEER_SCOUT' ? 'Verify & Release ₹500 Bounty' : 'Verify listing'}
                                                    </span>
                                                </button>
                                            ) : item.bountyStatus === 'CREDITED' ? (
                                                <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                                                    <CheckCircle2 className="w-4 h-4" /> Bounty Credited
                                                </span>
                                            ) : (
                                                <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                                                    <CheckCircle2 className="w-4 h-4" /> Verified
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </div>
                )}

                {/* ---------------- List a room ---------------- */}
                {activeTab === 'list' && (
                    <div className="max-w-2xl mx-auto bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
                        <h2 className="text-xl font-bold text-slate-900 mb-1">List a Room Vacancy</h2>
                        <p className="text-xs text-slate-500 mb-6">
                            Choose whether you are the direct property owner or a peer scout. Every listing is checked by our
                            team before it earns the Verified badge.
                        </p>

                        <div className="grid grid-cols-2 gap-3 mb-6">
                            <button
                                type="button"
                                onClick={() => setListType('PEER')}
                                className={`p-3 rounded-xl border text-left transition ${listType === 'PEER' ? 'border-sky-600 bg-sky-50/50' : 'border-slate-200 hover:bg-slate-50'}`}
                            >
                                <div className="font-semibold text-xs text-sky-900">Peer / Senior Scout</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">List a flat/PG and earn ₹500 bounty</div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setListType('LANDLORD')}
                                className={`p-3 rounded-xl border text-left transition ${listType === 'LANDLORD' ? 'border-sky-600 bg-sky-50/50' : 'border-slate-200 hover:bg-slate-50'}`}
                            >
                                <div className="font-semibold text-xs text-slate-900">Direct Landlord</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">Post direct listing at ₹0 brokerage</div>
                            </button>
                        </div>

                        <form onSubmit={handleCreateListing} className="space-y-4 text-xs" noValidate>
                            <Field label="Property Name / Title" error={errors.title}>
                                <input
                                    type="text"
                                    placeholder="e.g. Sai Balaji PG or 3BHK Room Vacancy"
                                    value={formData.title}
                                    onChange={(e) => setField({ title: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>

                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Property type" error={errors.type}>
                                    <select
                                        value={formData.type}
                                        onChange={(e) => setField({ type: e.target.value })}
                                        className={inputCls}
                                    >
                                        {TYPES.map((t) => (
                                            <option key={t}>{t}</option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Suitable for" error={errors.gender}>
                                    <select
                                        value={formData.gender}
                                        onChange={(e) => setField({ gender: e.target.value })}
                                        className={inputCls}
                                    >
                                        {GENDERS.map((g) => (
                                            <option key={g} value={g}>
                                                {g === 'Any' ? 'Any (Co-ed)' : g}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Monthly Rent (₹)" error={errors.rent}>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="7000"
                                        value={formData.rent}
                                        onChange={(e) => setField({ rent: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="Security Deposit (₹)" error={errors.deposit}>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="14000"
                                        value={formData.deposit}
                                        onChange={(e) => setField({ deposit: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Campus Hub" error={errors.hub}>
                                    <select
                                        value={formData.hub}
                                        onChange={(e) => setField({ hub: e.target.value })}
                                        className={inputCls}
                                    >
                                        {HUBS.map((h) => (
                                            <option key={h}>{h}</option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Distance from campus (km)" error={errors.distanceKm}>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        placeholder="e.g. 1.5"
                                        value={formData.distanceKm}
                                        onChange={(e) => setField({ distanceKm: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Sharing" error={errors.sharing}>
                                    <select
                                        value={formData.sharing}
                                        onChange={(e) => setField({ sharing: e.target.value })}
                                        className={inputCls}
                                    >
                                        {SHARING.map((s) => (
                                            <option key={s}>{s}</option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Beds available" error={errors.availableBeds}>
                                    <input
                                        type="number"
                                        min="1"
                                        value={formData.availableBeds}
                                        onChange={(e) => setField({ availableBeds: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            <Field label="Amenities">
                                <div className="flex flex-wrap gap-1.5">
                                    {AMENITY_OPTIONS.map((a) => {
                                        const on = formData.amenities.includes(a);
                                        return (
                                            <button
                                                type="button"
                                                key={a}
                                                onClick={() =>
                                                    setField({
                                                        amenities: on
                                                            ? formData.amenities.filter((x) => x !== a)
                                                            : [...formData.amenities, a]
                                                    })
                                                }
                                                className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition ${
                                                    on
                                                        ? 'bg-sky-600 border-sky-600 text-white'
                                                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                {a}
                                            </button>
                                        );
                                    })}
                                </div>
                            </Field>

                            <Field label="House rules (one per line, optional)" error={errors.rules}>
                                <textarea
                                    rows={3}
                                    placeholder={'Entry by 10:30 PM\nNo smoking'}
                                    value={formData.rules}
                                    onChange={(e) => setField({ rules: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>

                            {uploadConfigured ? (
                                <Field label="Photos (optional)">
                                    <PhotoPicker
                                        photos={photos}
                                        onPick={addPhotos}
                                        onRemove={removePhoto}
                                        error={errors.imageUrl}
                                    />
                                </Field>
                            ) : (
                                <Field label="Photo link (optional)" error={errors.imageUrl}>
                                    <input
                                        type="text"
                                        placeholder="https://…"
                                        value={formData.imageUrl}
                                        onChange={(e) => setField({ imageUrl: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Your name" error={errors.submitterName}>
                                    <input
                                        type="text"
                                        placeholder={listType === 'LANDLORD' ? 'Owner name' : 'Your name'}
                                        value={formData.submitterName}
                                        onChange={(e) => setField({ submitterName: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="Contact Phone (WhatsApp)" error={errors.phone}>
                                    <input
                                        type="text"
                                        placeholder="+91 98765 43210"
                                        value={formData.phone}
                                        onChange={(e) => setField({ phone: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            {listType === 'PEER' && (
                                <div className="grid grid-cols-2 gap-4">
                                    <Field label="Your role">
                                        <select
                                            value={formData.role}
                                            onChange={(e) => setField({ role: e.target.value })}
                                            className={inputCls}
                                        >
                                            <option>Senior Student (Outgoing)</option>
                                            <option>Current Flatmate Seeking Replacement</option>
                                            <option>Local Resident Scout</option>
                                        </select>
                                    </Field>
                                    <Field label="Landlord's name (for verification call)" error={errors.landlordName}>
                                        <input
                                            type="text"
                                            placeholder="e.g. Venkatesh Rao"
                                            value={formData.landlordName}
                                            onChange={(e) => setField({ landlordName: e.target.value })}
                                            className={inputCls}
                                        />
                                    </Field>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={submitting}
                                className={`w-full mt-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg text-xs transition disabled:opacity-60 flex items-center justify-center gap-2 ${focusRing}`}
                            >
                                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                {listType === 'LANDLORD' ? 'Submit Direct Listing' : 'Submit Listing & Register for ₹500 Bounty'}
                            </button>
                        </form>
                    </div>
                )}
            </main>

            <footer className="relative z-10 border-t border-blue-100 bg-white/85 backdrop-blur">
                <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>© 2026 CampusNest • Zero-brokerage student housing</span>
                    <span>Reservations are recorded but no real payment is charged yet.</span>
                </div>
            </footer>

            {/* ---------------- Detail modal ---------------- */}
            <AnimatePresence>
                {selectedProperty && (
                    <motion.div
                        key="detail-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
                        onClick={() => setSelectedProperty(null)}
                    >
                        <motion.div
                            key="detail-dialog"
                            initial={{ opacity: 0, scale: 0.94, y: 16 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 12 }}
                            transition={SPRING}
                            className="bg-white rounded-3xl max-w-lg w-full p-6 relative max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200/80"
                            onClick={(e) => e.stopPropagation()}
                            role="dialog"
                            aria-modal="true"
                            aria-label={selectedProperty.title}
                        >
                            <motion.button
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={() => setSelectedProperty(null)}
                                aria-label="Close"
                                className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white/95 shadow-md flex items-center justify-center text-slate-500 hover:text-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </motion.button>

                            <div className="relative mb-4 overflow-hidden rounded-2xl bg-slate-100">
                                <AnimatePresence mode="wait">
                                    <motion.img
                                        key={galleryIdx}
                                        src={optimizedImage(selectedProperty.images[galleryIdx] || selectedProperty.images[0], 1200)}
                                        alt={selectedProperty.title}
                                        initial={{ opacity: 0.4, scale: 1.02 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0.4 }}
                                        transition={{ duration: 0.2 }}
                                        className="w-full h-56 object-cover"
                                    />
                                </AnimatePresence>
                                {selectedProperty.images.length > 1 && (
                                    <>
                                        <motion.button
                                            whileTap={{ scale: 0.9 }}
                                            onClick={() =>
                                                setGalleryIdx(
                                                    (galleryIdx - 1 + selectedProperty.images.length) %
                                                    selectedProperty.images.length
                                                )
                                            }
                                            aria-label="Previous photo"
                                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 shadow-md flex items-center justify-center hover:bg-white"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </motion.button>
                                        <motion.button
                                            whileTap={{ scale: 0.9 }}
                                            onClick={() => setGalleryIdx((galleryIdx + 1) % selectedProperty.images.length)}
                                            aria-label="Next photo"
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 shadow-md flex items-center justify-center hover:bg-white"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </motion.button>
                                        <span className="absolute bottom-2.5 right-2.5 bg-slate-950/70 backdrop-blur-sm text-white text-[10px] font-semibold px-2 py-0.5 rounded-md tabular-nums">
                                            {galleryIdx + 1}/{selectedProperty.images.length}
                                        </span>
                                    </>
                                )}
                            </div>

                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-display text-lg font-bold text-slate-900">{selectedProperty.title}</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {selectedProperty.hub} • {selectedProperty.distance}
                                    </p>
                                </div>
                                <motion.button
                                    whileTap={{ scale: 0.85 }}
                                    onClick={() => toggleSave(selectedProperty.id)}
                                    aria-label="Save room"
                                    className="shrink-0 w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                                >
                                    <Heart
                                        className={`w-4 h-4 ${savedIds.includes(selectedProperty.id) ? 'fill-rose-500 text-rose-500' : 'text-slate-500'}`}
                                    />
                                </motion.button>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                                <StatusBadge status={selectedProperty.status} />
                                <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-md font-medium">
                                    {selectedProperty.type}
                                </span>
                                <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-md font-medium">
                                    {selectedProperty.sharing}
                                </span>
                                {selectedProperty.verifiedAt && (
                                    <span className="text-slate-400">Verified {selectedProperty.verifiedAt}</span>
                                )}
                            </div>

                            <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200/70 rounded-2xl grid grid-cols-3 gap-2">
                                <div>
                                    <span className="text-xs text-slate-500">Rent</span>
                                    <p className="font-display text-base font-bold text-slate-900 tabular-nums">{formatINR(selectedProperty.rent)}/mo</p>
                                </div>
                                <div>
                                    <span className="text-xs text-slate-500">Deposit</span>
                                    <p className="font-display text-base font-bold text-slate-900 tabular-nums">{formatINR(selectedProperty.deposit)}</p>
                                </div>
                                <div>
                                    <span className="text-xs text-slate-500">For</span>
                                    <p className="font-display text-base font-bold text-slate-900">
                                        {selectedProperty.gender === 'Any' ? 'Co-ed' : selectedProperty.gender}
                                    </p>
                                </div>
                            </div>

                            <p className="mt-3 text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                                <BedDouble className="w-3.5 h-3.5 text-sky-500" />
                                {selectedProperty.availableBeds > 0
                                    ? `${selectedProperty.availableBeds} bed(s) available`
                                    : 'No beds available right now'}
                                <span className="mx-1">•</span>
                                Listed by {selectedProperty.submitterName}
                            </p>

                            {selectedProperty.amenities.length > 0 && (
                                <div className="mt-4">
                                    <h4 className="text-xs font-semibold text-slate-700 mb-1.5">Amenities Included</h4>
                                    <div className="flex flex-wrap gap-1.5">
                                        {selectedProperty.amenities.map((item) => (
                                            <span key={item} className="text-xs bg-sky-50 text-sky-700 border border-sky-100 px-2.5 py-0.5 rounded-md font-medium">
                                                {item}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedProperty.rules?.length > 0 && (
                                <div className="mt-4">
                                    <h4 className="text-xs font-semibold text-slate-700 mb-1.5">House Rules</h4>
                                    <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                                        {selectedProperty.rules.map((r) => (
                                            <li key={r}>{r}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <div className="mt-6 flex gap-3">
                                <a
                                    href={`tel:${selectedProperty.phone.replace(/\s/g, '')}`}
                                    className="flex-1 py-2.5 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold text-center hover:bg-slate-50 transition flex items-center justify-center gap-1.5"
                                >
                                    <Phone className="w-3.5 h-3.5" /> Call Owner
                                </a>
                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.97 }}
                                    disabled={selectedProperty.availableBeds < 1}
                                    onClick={() => startBooking(selectedProperty)}
                                    className="flex-1 py-2.5 bg-gradient-to-r from-sky-600 to-blue-600 text-white rounded-xl text-xs font-semibold hover:from-sky-500 hover:to-blue-500 shadow-md shadow-sky-500/20 transition disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none disabled:cursor-not-allowed"
                                >
                                    Reserve Bed (₹1,000)
                                </motion.button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ---------------- Booking modal ---------------- */}
            <AnimatePresence>
                {bookingProperty && (
                    <motion.div
                        key="booking-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            key="booking-dialog"
                            initial={{ opacity: 0, scale: 0.94, y: 16 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 12 }}
                            transition={SPRING}
                            className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl border border-slate-200/80"
                            role="dialog"
                            aria-modal="true"
                        >
                            {bookingResult ? (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="space-y-3"
                                >
                                    <motion.div
                                        initial={{ scale: 0.5, rotate: -15 }}
                                        animate={{ scale: 1, rotate: 0 }}
                                        transition={SPRING}
                                    >
                                        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                                    </motion.div>
                                    <h3 className="font-display text-base font-bold text-slate-900">Bed reserved!</h3>
                                    <p className="text-xs text-slate-500">
                                        A bed at <span className="font-semibold">{bookingProperty.title}</span> is held for you until{' '}
                                        <span className="font-semibold">
                                            {new Date(bookingResult.expiresAt).toLocaleString('en-IN', {
                                                dateStyle: 'medium',
                                                timeStyle: 'short'
                                            })}
                                        </span>
                                        . Call the owner to arrange your visit.
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                        Token reference #{bookingResult.tokenId}. No real payment has been taken yet.
                                    </p>
                                    <motion.button
                                        whileTap={{ scale: 0.97 }}
                                        onClick={closeBooking}
                                        className="w-full mt-2 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition"
                                    >
                                        Close
                                    </motion.button>
                                </motion.div>
                            ) : (
                                <div className="space-y-4 text-left">
                                    <div className="text-center">
                                        <div className="w-10 h-10 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
                                            <IndianRupee className="w-5 h-5" />
                                        </div>
                                        <h3 className="font-display text-base font-bold text-slate-900 mt-3">Hold a bed for 48 hours</h3>
                                        <p className="text-xs text-slate-600 mt-1 font-medium">{bookingProperty.title}</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            ₹1,000 refundable token. The bed is released automatically if the hold expires.
                                        </p>
                                    </div>

                                    <div className="space-y-3 text-xs">
                                        <Field label="Your name" error={bookingErrors.name}>
                                            <input
                                                type="text"
                                                value={bookingForm.name}
                                                onChange={(e) => setBookingForm((f) => ({ ...f, name: e.target.value }))}
                                                className={inputCls}
                                            />
                                        </Field>
                                        <Field label="Mobile number" error={bookingErrors.phone}>
                                            <input
                                                type="text"
                                                placeholder="+91 98765 43210"
                                                value={bookingForm.phone}
                                                onChange={(e) => setBookingForm((f) => ({ ...f, phone: e.target.value }))}
                                                className={inputCls}
                                            />
                                        </Field>
                                        {bookingErrors.form && (
                                            <p className="text-[11px] text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                                                {bookingErrors.form}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex gap-2">
                                        <button
                                            onClick={closeBooking}
                                            className="flex-1 py-2.5 border border-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-50 transition"
                                        >
                                            Cancel
                                        </button>
                                        <motion.button
                                            whileTap={{ scale: 0.97 }}
                                            onClick={confirmBooking}
                                            disabled={bookingBusy}
                                            className="flex-1 py-2.5 bg-gradient-to-r from-sky-600 to-blue-600 text-white rounded-xl text-xs font-semibold disabled:opacity-60 flex items-center justify-center gap-1.5 shadow-md shadow-sky-500/20"
                                        >
                                            {bookingBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                            Reserve bed
                                        </motion.button>
                                    </div>
                                    <p className="text-[10px] text-slate-400 text-center">
                                        Demo mode: the reservation is saved but no money is charged.
                                    </p>
                                </div>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <Toast message={toast} onClose={() => setToast('')} />
        </div>
        </MotionConfig>
    );
}
