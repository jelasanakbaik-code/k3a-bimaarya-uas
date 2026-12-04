import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, MapPin, RefreshCw, Upload, X } from 'lucide-react';
import { formatDateDisplay, nowTimeHHMMSS, todayISO } from '../utils/dateFormat';

interface SelfieCameraModalProps {
  mode: 'clock-in' | 'clock-out';
  officeLocation: string;
  submitting: boolean;
  onConfirm: (photoDataUrl: string, notes: string, locationText: string) => Promise<void>;
  onClose: () => void;
}

function compressCanvasToJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  srcWidth: number,
  srcHeight: number,
  mirror: boolean
): string {
  const size = 320;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const minSide = Math.min(srcWidth, srcHeight);
  const sx = (srcWidth - minSide) / 2;
  const sy = (srcHeight - minSide) / 2;

  ctx.save();
  if (mirror) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, minSide, minSide, 0, 0, size, size);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.68);
}

export const SelfieCameraModal: React.FC<SelfieCameraModalProps> = ({
  mode,
  officeLocation,
  submitting,
  onConfirm,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [locationText, setLocationText] = useState(officeLocation);
  const [liveTime, setLiveTime] = useState(nowTimeHHMMSS());

  useEffect(() => {
    const timer = window.setInterval(() => setLiveTime(nowTimeHHMMSS()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Kamera browser tidak tersedia. Gunakan tombol pilih foto kamera perangkat di bawah.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch {
        if (active) {
          setCameraError('Izin kamera belum aktif atau perangkat tidak memiliki kamera. Anda dapat mengambil foto via kamera bawaan.');
        }
      }
    }
    void startCamera();

    // Optional geolocation tag
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(4);
          const lng = pos.coords.longitude.toFixed(4);
          setLocationText(`${officeLocation} (${lat}, ${lng})`);
        },
        () => undefined,
        { timeout: 3500 }
      );
    }

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [officeLocation]);

  const handleInstantCaptureAndSubmit = async () => {
    if (previewPhoto) {
      await onConfirm(previewPhoto, notes, locationText);
      return;
    }
    if (videoRef.current && cameraReady && videoRef.current.videoWidth > 0) {
      const dataUrl = compressCanvasToJpeg(
        videoRef.current,
        videoRef.current.videoWidth,
        videoRef.current.videoHeight,
        true
      );
      if (dataUrl) {
        setPreviewPhoto(dataUrl);
        await onConfirm(dataUrl, notes, locationText);
      }
    }
  };

  const handleFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const compressed = compressCanvasToJpeg(img, img.width, img.height, false);
        setPreviewPhoto(compressed);
        setCameraError('');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const isClockIn = mode === 'clock-in';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isClockIn ? 'Selfie Masuk (Clock-In)' : 'Selfie Pulang (Clock-Out)'}
            </h3>
            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
              {formatDateDisplay(todayISO())} · {liveTime}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
            aria-label="Tutup kamera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="relative aspect-square w-full max-w-[280px] mx-auto rounded-3xl overflow-hidden bg-slate-900 border border-slate-200">
            {previewPhoto ? (
              <img
                src={previewPhoto}
                alt="Pratinjau foto selfie presensi"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-slate-300">
                    <Camera className="w-10 h-10 mb-2 text-slate-400" />
                    <p className="text-xs leading-relaxed">
                      {cameraError || 'Menghubungkan kamera depan...'}
                    </p>
                  </div>
                )}
                {cameraReady && (
                  <div className="pointer-events-none absolute inset-5 rounded-full border-2 border-dashed border-emerald-400/70" />
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleFileFallback}
              className="hidden"
            />
            {previewPhoto ? (
              <button
                type="button"
                onClick={() => setPreviewPhoto('')}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Ambil Ulang
              </button>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="w-3.5 h-3.5" />
                Pilih / Ambil Foto Kamera
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200/80">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{locationText}</span>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan singkat (opsional, mis. WFO Lantai 3)"
              maxLength={250}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="p-5 pt-3 border-t border-slate-100 bg-white pb-safe">
          <button
            type="button"
            disabled={submitting || (!cameraReady && !previewPhoto)}
            onClick={handleInstantCaptureAndSubmit}
            className={`w-full min-h-[48px] rounded-2xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              isClockIn
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20'
                : 'bg-slate-900 hover:bg-slate-800 shadow-lg shadow-slate-900/15'
            }`}
          >
            {previewPhoto ? <Check className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
            <span>
              {submitting
                ? 'Menyimpan Presensi...'
                : previewPhoto
                  ? isClockIn
                    ? 'Konfirmasi & Clock-In Masuk'
                    : 'Konfirmasi & Clock-Out Pulang'
                  : isClockIn
                    ? 'Ambil Selfie & Clock-In Masuk'
                    : 'Ambil Selfie & Clock-Out Pulang'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
