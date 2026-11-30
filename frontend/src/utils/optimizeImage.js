const DEFAULT_FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';

/**
 * Transforms Cloudinary URLs to serve auto-formatted, auto-quality cropped thumbnails.
 * Safely falls back for non-Cloudinary or missing URLs.
 */
export function getOptimizedImageUrl(url, width = 600, height = 400) {
    if (typeof url !== 'string' || !url.trim()) {
        return DEFAULT_FALLBACK_IMAGE;
    }
    const marker = '/upload/';
    if (!url.includes('res.cloudinary.com') || !url.includes(marker)) {
        return url;
    }
    return url.replace(marker, `${marker}f_auto,q_auto,w_${width},h_${height},c_fill,g_auto/`);
}
