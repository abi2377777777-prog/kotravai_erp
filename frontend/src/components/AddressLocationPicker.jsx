import { useState } from 'react';
import { MapPin, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../services/api';

/**
 * Reusable Geolocation + Reverse Geocoding address input.
 * - Never hardcodes any city or address.
 * - Never forces location permission; manual entry always works.
 */
export default function AddressLocationPicker({
  value = '',
  onChange,
  label,
  placeholder,
  required = false,
}) {
  const { t, i18n } = useTranslation();
  const [detecting, setDetecting] = useState(false);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      toast.error(t('customer.locationDenied'));
      return;
    }

    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          let resolved = '';

          try {
            const res = await api.get(`/customer/reverse-geocode?lat=${latitude}&lon=${longitude}`, {
              skipToast: true,
            });
            resolved = res.data?.data?.formattedAddress || res.data?.data?.displayName || '';
          } catch {
            // Direct browser Nominatim fallback if backend proxy fails
            const lang = i18n.language === 'ta' ? 'ta,en' : 'en';
            const direct = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1`,
              { headers: { 'Accept-Language': lang } }
            );
            if (direct.ok) {
              const json = await direct.json();
              const addr = json.address || {};
              const locality = addr.city || addr.town || addr.village || addr.municipality || addr.suburb || '';
              const parts = [addr.road, locality, addr.state_district, addr.state, addr.postcode].filter(Boolean);
              resolved = parts.length > 0 ? Array.from(new Set(parts)).join(', ') : json.display_name || '';
            }
          }

          if (resolved) {
            onChange(resolved);
            toast.success(t('customer.addressAutoFilled'));
          } else {
            toast.error(t('customer.locationDenied'));
          }
        } catch {
          toast.error(t('customer.locationDenied'));
        } finally {
          setDetecting(false);
        }
      },
      () => {
        setDetecting(false);
        toast.error(t('customer.locationDenied'));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="block text-xs font-bold">
          {label || t('customer.shippingAddress')}
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={detecting}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-earth-forest dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition disabled:opacity-60"
          >
            {detecting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MapPin className="w-3.5 h-3.5" />
            )}
            <span>{detecting ? t('customer.detectingLocation') : t('customer.detectLocation')}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
              title={t('customer.clearAddress')}
            >
              <X className="w-3 h-3" />
              <span>{t('customer.clearAddress')}</span>
            </button>
          )}
        </div>
      </div>

      <textarea
        rows={2}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || t('customer.shippingAddress')}
        className="input-field resize-none"
      />
    </div>
  );
}
