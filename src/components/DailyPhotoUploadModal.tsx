"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import exifr from "exifr";

export interface DailyPhotoItem {
  id?: number | string;
  title?: string;
  content?: string;
  imageUrl?: string;
  imageUrls?: string[];
  date?: string;
  location?: string;
  video?: string;
  isPrivate?: boolean;
}

interface DailyPhotoUploadModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded: (items: DailyPhotoItem[]) => void;
}

const SESSION_KEY = "CHAMNONG_ADMIN_SESSION";
// Cloudflare KV에 한 번에 저장할 수 있는 최대 크기 (functions/api/media/upload.js의 MAX_SIZE와 같음)
const MAX_VIDEO_BYTES = 24 * 1024 * 1024;

// 사진을 웹에 맞게 적당한 크기(가로 최대 1400px)로 줄여 올립니다.
function resizeImage(file: File, maxWidth = 1400): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("이미지 변환을 준비하지 못했습니다.");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("사진 파일을 읽지 못했습니다."));
    };
    img.src = url;
  });
}

async function verifyAdminPassword(pw: string): Promise<boolean> {
  const res = await fetch("/api/admin/verify", {
    method: "POST",
    headers: { "x-admin-password": pw.trim() },
  });
  return res.ok;
}

function readSavedPassword(): string {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    if (parsed?.expires && Date.now() < parsed.expires && parsed?.pw) {
      return String(parsed.pw).trim();
    }
  } catch {
    /* ignore */
  }
  return "";
}

export default function DailyPhotoUploadModal({
  open,
  onClose,
  onUploaded,
}: DailyPhotoUploadModalProps) {
  const [authState, setAuthState] = useState<"checking" | "login" | "ready">("checking");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // 글 쓰기 옵션: 사진만 올리기 / 사진 + 글 함께 올리기
  const [withText, setWithText] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [content, setContent] = useState("");

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState("");
  const [videoError, setVideoError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [submitError, setSubmitError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // 모달이 열릴 때 기존 관리자 로그인(30일 유지) 여부를 확인합니다.
  useEffect(() => {
    if (!open) return;
    let active = true;
    setAuthError("");
    setSubmitError("");

    const savedPw = readSavedPassword();
    if (!savedPw) {
      setAuthState("login");
      return;
    }

    setAuthState("checking");
    verifyAdminPassword(savedPw)
      .then((ok) => {
        if (!active) return;
        if (ok) {
          setPassword(savedPw);
          setAuthState("ready");
        } else {
          localStorage.removeItem(SESSION_KEY);
          setAuthState("login");
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthState("login");
      });

    return () => {
      active = false;
    };
  }, [open]);

  // ESC 키로 닫기 (업로드 중에는 실수로 닫히지 않게 방지)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isUploading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isUploading, onClose]);

  const clearPhotos = () => {
    previews.forEach((url) => URL.revokeObjectURL(url));
    setFiles([]);
    setPreviews([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const clearVideo = () => {
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(null);
    setVideoPreview("");
    setVideoError("");
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  const resetForm = () => {
    setTitle("");
    setLocation("");
    setContent("");
    setWithText(false);
    setIsPrivate(false);
    setSubmitError("");
    setProgressText("");
    clearPhotos();
    clearVideo();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const pw = password.trim();
    if (!pw) {
      setAuthError("관리자 비밀번호를 입력해 주세요.");
      return;
    }
    setIsLoggingIn(true);
    setAuthError("");
    try {
      const ok = await verifyAdminPassword(pw);
      if (ok) {
        localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            expires: Date.now() + 30 * 24 * 60 * 60 * 1000,
            pw,
          })
        );
        setAuthState("ready");
      } else {
        setAuthError("비밀번호가 올바르지 않습니다. 다시 확인해 주세요.");
      }
    } catch {
      setAuthError("서버와 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    if (picked.length === 0) return;

    setSubmitError("");
    const existingKeys = new Set(files.map((f) => `${f.name}_${f.size}_${f.lastModified}`));
    const uniqueNew = picked.filter((f) => !existingKeys.has(`${f.name}_${f.size}_${f.lastModified}`));
    const toAdd = uniqueNew.length > 0 ? uniqueNew : picked;
    const newUrls = toAdd.map((file) => URL.createObjectURL(file));

    const isFirstBatch = files.length === 0;
    setFiles((prev) => [...prev, ...toAdd]);
    setPreviews((prev) => [...prev, ...newUrls]);
    e.target.value = "";

    // 첫 사진에 위치 정보(GPS)가 있으면 자동으로 채워 줍니다.
    if (isFirstBatch && !location.trim()) {
      try {
        const gps = await exifr.gps(toAdd[0]);
        if (gps && gps.latitude && gps.longitude) {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${gps.latitude}&lon=${gps.longitude}&zoom=14&addressdetails=1`
          );
          const data = await res.json();
          if (data && data.address) {
            const province = data.address.province || data.address.state || "";
            const city = data.address.city || data.address.town || data.address.county || "";
            const suburb =
              data.address.suburb || data.address.village || data.address.neighbourhood || "";
            const locationStr = `${province} ${city} ${suburb}`.trim().replace(/\s+/g, " ");
            if (locationStr) setLocation(locationStr);
          }
        }
      } catch {
        /* 위치 정보 없는 사진은 조용히 무시 */
      }
    }
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setSubmitError("");

    if (file.type && !file.type.startsWith("video/")) {
      setVideoError("동영상 파일만 고를 수 있어요. (mp4, mov 등)");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setVideoError(
        `영상 파일이 ${sizeMb}MB로 너무 커서 올릴 수 없어요. 24MB 이하로 줄여서 다시 골라 주세요.`
      );
      return;
    }

    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    setVideoError("");
  };

  const removeFileAt = (idx: number) => {
    const targetUrl = previews[idx];
    if (targetUrl) URL.revokeObjectURL(targetUrl);
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveFile = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= files.length) return;
    setFiles((prev) => {
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
    setPreviews((prev) => {
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const handleSubmit = async () => {
    if (files.length === 0 && !videoFile) {
      setSubmitError("사진이나 동영상을 하나 이상 선택해 주세요.");
      return;
    }

    const adminPw = password.trim() || readSavedPassword();
    if (!adminPw) {
      setAuthState("login");
      return;
    }

    setIsUploading(true);
    setSubmitError("");
    setProgressText(files.length > 0 ? `0 / ${files.length}장 준비 중...` : "동영상 준비 중...");

    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgressText(`${i + 1} / ${files.length}장 사진 올리는 중...`);
        const dataUrl = await resizeImage(file, 1400);
        const upRes = await fetch("/api/media/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-password": adminPw,
          },
          body: JSON.stringify({ dataUrl, prefix: "photo", filename: file.name }),
        });
        const upData = await upRes.json().catch(() => ({}));
        if (!upRes.ok || !upData.url) {
          throw new Error(upData.error || "사진 업로드에 실패했습니다.");
        }
        uploadedUrls.push(upData.url);
      }

      // 동영상은 multipart/form-data로 원본 그대로 올립니다 (prefix: photo_vid)
      let videoUrl = "";
      if (videoFile) {
        setProgressText("동영상 올리는 중...");
        const form = new FormData();
        form.append("file", videoFile, videoFile.name);
        form.append("prefix", "photo_vid");
        const vidRes = await fetch("/api/media/upload", {
          method: "POST",
          headers: { "x-admin-password": adminPw },
          body: form,
        });
        const vidData = await vidRes.json().catch(() => ({}));
        if (!vidRes.ok || !vidData.url) {
          throw new Error(vidData.error || "동영상 업로드에 실패했습니다. (최대 24MB)");
        }
        videoUrl = vidData.url;
      }

      setProgressText("나의 일상 저장 중...");
      const trimmedContent = withText ? content.trim() : "";
      const res = await fetch("/api/content/photos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": adminPw,
        },
        body: JSON.stringify({
          title: title.trim(),
          content: trimmedContent,
          imageUrl: uploadedUrls[0] || "",
          imageUrls: uploadedUrls,
          video: videoUrl,
          location: location.trim(),
          isPrivate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem(SESSION_KEY);
          setAuthState("login");
        }
        throw new Error(data.error || "일상 등록에 실패했습니다.");
      }

      if (Array.isArray(data.items)) {
        onUploaded(data.items);
      }

      resetForm();
      onClose();
      const mediaParts = [
        uploadedUrls.length > 0 ? `사진 ${uploadedUrls.length}장` : "",
        videoUrl ? "동영상 1개" : "",
      ].filter(Boolean);
      const mediaLabel = mediaParts.join(" + ");
      alert(
        `✅ 일상 ${mediaLabel}${trimmedContent ? "과 글이" : "이"} 등록되었습니다!`
      );
    } catch (err: any) {
      setSubmitError(err?.message || "올리는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsUploading(false);
      setProgressText("");
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="나의 일상 바로 올리기"
      className="fixed inset-0 z-[140] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={() => {
        if (!isUploading) onClose();
      }}
    >
      <div
        className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-primary/10 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 헤더 */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-gray-100 flex items-center justify-between gap-3 bg-[#fbfaf5]">
          <div>
            <h2 className="t-h2 text-foreground">
              📸 사진 · 영상 · 글 바로 올리기
            </h2>
            <p className="text-xs text-foreground/60 font-medium mt-0.5">
              관리자 메뉴로 가지 않고 여기서 바로 사진·동영상과 글을 올릴 수 있어요.
            </p>
          </div>
          <button
            type="button"
            disabled={isUploading}
            onClick={onClose}
            aria-label="창 닫기"
            className="w-10 h-10 rounded-full bg-white border border-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center text-lg font-bold shrink-0 cursor-pointer disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* 본문 영역 */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1">
          {authState === "checking" && (
            <div className="py-12 text-center text-sm font-bold text-foreground/60">
              관리자 로그인 상태를 확인하고 있습니다... 🌱
            </div>
          )}

          {authState === "login" && (
            <form onSubmit={handleLogin} className="space-y-4 py-2">
              <div className="rounded-2xl bg-primary/5 border border-primary/15 p-4 text-sm text-foreground/80 leading-relaxed">
                <p className="font-bold text-primary mb-1">🔐 주인장 확인이 필요합니다</p>
                <p className="text-xs sm:text-sm text-foreground/70">
                  관리자 비밀번호를 한 번만 입력하면 이 기기에서 30일 동안 다시 묻지 않고 바로 올릴 수 있습니다.
                </p>
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="관리자 비밀번호 입력"
                  autoFocus
                  className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3.5 pr-12 text-base font-bold outline-none focus:border-primary transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500 px-2 py-1 cursor-pointer"
                >
                  {showPassword ? "숨김" : "보기"}
                </button>
              </div>

              {authError && (
                <p className="text-xs sm:text-sm font-bold text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full min-h-[48px] rounded-2xl bg-primary text-white font-black text-base shadow-md shadow-primary/15 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {isLoggingIn ? "확인 중..." : "확인하고 올리기"}
              </button>
            </form>
          )}

          {authState === "ready" && (
            <div className="space-y-5">
              {/* 글 쓰기 옵션 선택 */}
              <div>
                <span className="text-xs font-black text-gray-500 block mb-2">
                  올리기 옵션 선택
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setWithText(false)}
                    className={`min-h-[48px] px-3 py-2.5 rounded-2xl border-2 text-sm font-black transition-all cursor-pointer ${
                      !withText
                        ? "border-primary bg-primary/10 text-primary shadow-xs"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    📷 사진·영상만 올리기
                  </button>
                  <button
                    type="button"
                    onClick={() => setWithText(true)}
                    className={`min-h-[48px] px-3 py-2.5 rounded-2xl border-2 text-sm font-black transition-all cursor-pointer ${
                      withText
                        ? "border-primary bg-primary/10 text-primary shadow-xs"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    ✍️ 사진·영상 + 글 함께 올리기
                  </button>
                </div>
              </div>

              {/* 사진 선택 */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-black text-gray-500">
                    사진 선택 (여러 장 가능)
                  </label>
                  {files.length > 0 && (
                    <button
                      type="button"
                      onClick={clearPhotos}
                      className="text-xs font-bold text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      전체 비우기 ({files.length}장)
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="w-full text-xs text-gray-600 file:mr-3 file:py-3 file:px-5 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-primary/10 file:text-primary hover:file:bg-primary/15 cursor-pointer"
                />
                <p className="text-xs text-gray-400 mt-1.5">
                  💡 한 번에 여러 장을 고르거나, 버튼을 다시 눌러 사진을 이어서 추가할 수 있어요. 사진 없이 동영상만 올려도 돼요.
                </p>

                {previews.length > 0 && (
                  <div className="mt-3.5 pt-3.5 border-t border-gray-100">
                    <p className="text-xs font-black text-primary mb-2">
                      선택된 사진 {previews.length}장 (1번이 대표 사진)
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {previews.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="relative rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 aspect-square"
                        >
                          <img
                            src={url}
                            alt={`선택된 사진 ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 bg-black/65 text-white text-xs font-black px-1.5 py-0.5 rounded-full">
                            {idx === 0 ? "대표" : idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFileAt(idx)}
                            aria-label={`${idx + 1}번 사진 제거`}
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/90 hover:bg-red-600 text-white text-xs font-black flex items-center justify-center cursor-pointer"
                          >
                            ✕
                          </button>
                          {previews.length > 1 && (
                            <div className="absolute bottom-1 inset-x-1 flex justify-between gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveFile(idx, -1)}
                                aria-label="앞으로 이동"
                                className="px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-bold disabled:opacity-25 cursor-pointer"
                              >
                                ◀
                              </button>
                              <button
                                type="button"
                                disabled={idx === previews.length - 1}
                                onClick={() => moveFile(idx, 1)}
                                aria-label="뒤로 이동"
                                className="px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-bold disabled:opacity-25 cursor-pointer"
                              >
                                ▶
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 동영상 선택 */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-black text-gray-500">
                    동영상 선택 (선택 · 1개 · 최대 24MB)
                  </label>
                  {videoFile && (
                    <button
                      type="button"
                      onClick={clearVideo}
                      className="min-h-[40px] px-2 text-xs font-bold text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      동영상 빼기
                    </button>
                  )}
                </div>

                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleVideoChange}
                  className="w-full text-xs text-gray-600 file:mr-3 file:py-3 file:px-5 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-primary/10 file:text-primary hover:file:bg-primary/15 cursor-pointer"
                />
                <p className="text-xs text-gray-400 mt-1.5">
                  💡 mp4·mov 영상을 1개 올릴 수 있어요. 24MB가 넘는 영상은 고르는 즉시 안내해 드려요.
                </p>

                {videoError && (
                  <p className="mt-2 text-xs sm:text-sm font-bold text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
                    {videoError}
                  </p>
                )}

                {videoFile && videoPreview && (
                  <div className="mt-3 rounded-2xl overflow-hidden border border-gray-200 bg-black">
                    <video
                      src={videoPreview}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-64 object-contain block bg-black"
                    />
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border-t border-gray-100">
                      <span className="text-xs font-bold text-gray-600 truncate">
                        🎬 {videoFile.name} · {(videoFile.size / (1024 * 1024)).toFixed(1)}MB
                      </span>
                      <button
                        type="button"
                        onClick={clearVideo}
                        aria-label="선택한 동영상 빼기"
                        className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-red-50 text-red-600 text-xs font-black hover:bg-red-100 cursor-pointer shrink-0"
                      >
                        빼기 ✕
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 제목 & 위치 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-gray-500 block mb-1.5">
                    제목 (선택)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 아름다운 거제도의 아침"
                    className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-gray-500 block mb-1.5">
                    찍은 위치 (선택)
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="예: 거제도 동부면"
                    className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"
                  />
                </div>
              </div>

              {/* 사진 + 글 함께 올리기 선택 시 글 입력칸 표시 */}
              {withText && (
                <div>
                  <label className="text-xs font-black text-primary block mb-1.5">
                    ✍️ 사진·영상과 함께 남길 글
                  </label>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={5}
                    placeholder="오늘 있었던 일이나 사진·영상에 담긴 이야기를 자유롭게 적어보세요."
                    className="w-full border-2 border-primary/30 bg-[#fdfcf8] rounded-2xl px-4 py-3.5 text-sm sm:text-base leading-relaxed outline-none focus:border-primary transition-colors resize-y"
                  />
                </div>
              )}

              {/* 🔒 나만 보기(비공개) 선택 */}
              <label className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-3 cursor-pointer transition-colors ${
                isPrivate ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white hover:bg-gray-50"
              }`}>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-amber-600 cursor-pointer shrink-0"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-black text-gray-800">🔒 나만 보기(비공개)</span>
                  <span className="block text-xs text-gray-500 mt-0.5 leading-relaxed">
                    체크하면 관리자로 로그인했을 때만 보이고, 일반 방문자에게는 목록과 공유 링크 모두 숨겨집니다.
                  </span>
                </span>
              </label>

              {submitError && (
                <p className="text-xs sm:text-sm font-bold text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
                  {submitError}
                </p>
              )}

              {/* 등록 버튼 */}
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isUploading || (files.length === 0 && !videoFile)}
                className="w-full min-h-[52px] rounded-2xl bg-primary text-white font-black text-base shadow-lg shadow-primary/15 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isUploading
                  ? `⏳ ${progressText || "올리는 중..."}`
                  : (() => {
                      const mediaLabel = [
                        files.length > 0 ? `사진 ${files.length}장` : "",
                        videoFile ? "동영상" : "",
                      ]
                        .filter(Boolean)
                        .join(" + ");
                      return `🚀 ${mediaLabel}${withText && content.trim() ? " + 글" : ""} 올리기`;
                    })()}
              </button>

              <div className="pt-1 flex justify-end">
                <Link
                  href="/admin#photo"
                  onClick={onClose}
                  className="text-xs font-bold text-foreground/55 hover:text-primary underline underline-offset-2"
                >
                  기존 일상 수정·삭제하러 가기 →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
