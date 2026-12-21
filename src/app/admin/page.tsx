"use client";

import React, { useState, useEffect, useRef } from "react";
import exifr from 'exifr';

// 오늘 날짜(한국 기준)를 yyyy-mm-dd로 돌려줍니다. 일기 기본 날짜로 씁니다.
// Cloudflare KV 한도(24MB) — functions/api/media/upload.js의 MAX_SIZE와 같음
const MAX_VIDEO_BYTES = 24 * 1024 * 1024;
const formatVideoSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)}MB`;

const todayKst = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

const AdminPage: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<"poem" | "diary" | "photo" | "signboard" | "file">("poem");

  // 서버에 비밀번호를 확인해 로그인 여부를 정한다 (하드코딩 비밀번호 없음)
  const verifyAdminPassword = async (pw: string) => {
    const res = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'x-admin-password': pw.trim() },
    });
    return res.ok;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const pw = password.trim();
    if (!pw) {
      alert("비밀번호를 입력해 주세요.");
      return;
    }
    setIsLoggingIn(true);
    try {
      if (await verifyAdminPassword(pw)) {
        // ✅ 30일짜리 세션 저장
        localStorage.setItem("CHAMNONG_ADMIN_SESSION", JSON.stringify({
          expires: Date.now() + 30 * 24 * 60 * 60 * 1000,
          pw,
        }));
        setIsAuthenticated(true);
      } else {
        alert("비밀번호가 틀렸습니다.");
      }
    } catch {
      alert("로그인 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  useEffect(() => {
    // ✅ 세션 자동 로그인 체크 (30일 유효) — 저장된 비번도 서버에서 다시 확인
    const session = localStorage.getItem("CHAMNONG_ADMIN_SESSION");
    if (session) {
      try {
        const parsed = JSON.parse(session);
        const savedPw = String(parsed?.pw || '').trim();
        if (parsed?.expires && Date.now() < parsed.expires && savedPw) {
          verifyAdminPassword(savedPw)
            .then((ok) => {
              if (ok) {
                setIsAuthenticated(true);
              } else {
                localStorage.removeItem("CHAMNONG_ADMIN_SESSION"); // 서버가 거부한 세션 삭제
              }
            })
            .catch(() => {
              /* 네트워크 오류 시 로그인 화면 유지 */
            });
        } else {
          localStorage.removeItem("CHAMNONG_ADMIN_SESSION"); // 만료·형식 오류 세션 삭제
        }
      } catch {
        localStorage.removeItem("CHAMNONG_ADMIN_SESSION");
      }
    }

    const handleHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash && ["poem", "diary", "photo", "signboard", "file"].includes(hash)) {
        setActiveTab(hash as any);
      }
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPath, setUploadPath] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  // --- 시 등록 관련 상태 (걷는 독서 디자인 버전) ---
  const [poemForm, setPoemForm] = useState({
    content: "적게 소유하고\n깊게 사랑하라",
    author: "박노해 시인",
    imageUrl: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&q=80&w=1000",
    opacity: 40, // 0~100 (어둡기)
    fontSize: 24, // 기본 폰트 크기
    fontColor: "#ffffff", // 기본 폰트 색상
    fontFamily: "var(--font-nanum-myeongjo), serif", // 기본 폰트
  });
  const [showAdvancedStyles, setShowAdvancedStyles] = useState(false);
  const [poemSubTab, setPoemSubTab] = useState<"form" | "preview">("form");
  const [poemPrivate, setPoemPrivate] = useState(false);
  const [isPoemSubmitting, setIsPoemSubmitting] = useState(false);
  const [poemList, setPoemList] = useState<any[]>([]);
  const [diaryList, setDiaryList] = useState<any[]>([]);
  const [photoList, setPhotoList] = useState<any[]>([]);
  const [signboardList, setSignboardList] = useState<any[]>([]);
  const [fileList, setFileList] = useState<any[]>([]);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [editItem, setEditItem] = useState<any>(null);
  const [editType, setEditType] = useState<'poems'|'diaries'|'photos'|'signboards'|null>(null);
  const [editForm, setEditForm] = useState({content:'',author:'',title:'',location:'',meaning:'',category:'현판',date:'',isPrivate:false});
  const [editImage, setEditImage] = useState<File|null>(null);
  const [editExistingImages, setEditExistingImages] = useState<string[]>([]);
  const [editNewImages, setEditNewImages] = useState<File[]>([]);
  const [editNewImagePreviews, setEditNewImagePreviews] = useState<string[]>([]);
  const [editExistingVideo, setEditExistingVideo] = useState("");
  const [editNewVideo, setEditNewVideo] = useState<File | null>(null);
  const [editNewVideoPreview, setEditNewVideoPreview] = useState("");
  const [editVideoError, setEditVideoError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const editImageRef = useRef<HTMLInputElement>(null);
  const editVideoRef = useRef<HTMLInputElement>(null);
  const [imageInfo, setImageInfo] = useState<{original: string, resized: string, w: number, h: number} | null>(null);

  const [listLoading, setListLoading] = useState(false);

  // --- 완성 이미지 파일 업로드 모드 ---
  const [poemMode, setPoemMode] = useState<'design' | 'upload'>('design');
  const [imageUploadForm, setImageUploadForm] = useState({ author: '박노해 시인' });
  const [imageUploadFile, setImageUploadFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [isImageUploading, setIsImageUploading] = useState(false);
  const imageUploadInputRef = useRef<HTMLInputElement>(null);

  // --- 일상 사진 올리기 관련 상태 (여러 장 누적 선택·순서 변경·개별 삭제 + 글 쓰기 옵션 지원) ---
  const [photoForm, setPhotoForm] = useState({ title: "", location: "", content: "", isPrivate: false });
  const [photoWithText, setPhotoWithText] = useState(false);
  const [photoImageFiles, setPhotoImageFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [photoVideoFile, setPhotoVideoFile] = useState<File | null>(null);
  const [photoVideoPreview, setPhotoVideoPreview] = useState("");
  const [photoVideoError, setPhotoVideoError] = useState("");
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState("");
  const photoImageInputRef = useRef<HTMLInputElement>(null);
  const photoVideoInputRef = useRef<HTMLInputElement>(null);

  // --- 현판과 글씨 이야기 관련 상태 ---
  const SIGNBOARD_CATEGORIES = ["현판", "주련", "서예·액자", "비석/기타"];
  const [signboardForm, setSignboardForm] = useState({
    title: "",
    meaning: "",
    content: "",
    location: "",
    author: "",
    category: "현판",
  });
  const [signboardImageFiles, setSignboardImageFiles] = useState<FileList | null>(null);
  const [signboardPreviews, setSignboardPreviews] = useState<string[]>([]);
  const [isSignboardUploading, setIsSignboardUploading] = useState(false);
  const signboardImageInputRef = useRef<HTMLInputElement>(null);

  const getAdminPassword = () => {
    if (password.trim()) return password.trim();
    try {
      const session = localStorage.getItem("CHAMNONG_ADMIN_SESSION");
      if (session) {
        const parsed = JSON.parse(session);
        if (parsed.pw) return parsed.pw;
      }
    } catch {
      /* ignore */
    }
    return "";
  };

  // ✅ 공용 미디어 업로드 (토큰 불필요, Cloudflare KV 직접 저장)
  const uploadMediaDataUrl = async (dataUrl: string, prefix: string, filename: string): Promise<string> => {
    const res = await fetch('/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-password': getAdminPassword(),
      },
      body: JSON.stringify({ dataUrl, prefix, filename }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '이미지 업로드에 실패했습니다.');
    return data.url;
  };

  const uploadMediaFile = async (file: File, prefix: string, customName?: string): Promise<{ url: string; key: string; name: string }> => {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('prefix', prefix);
    if (customName) form.append('name', customName);

    const res = await fetch('/api/media/upload', {
      method: 'POST',
      headers: { 'x-admin-password': getAdminPassword() },
      body: form,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '파일 업로드에 실패했습니다.');
    return { url: data.url, key: data.key, name: data.name };
  };

  const loadList = async (type: 'poems' | 'diaries' | 'photos' | 'signboards' | 'files') => {
    setListLoading(true);
    try {
      if (type === 'signboards') {
        const res = await fetch(`/api/signboards?_t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && Array.isArray(data.signboards)) setSignboardList(data.signboards);
        return;
      }
      if (type === 'files') {
        const res = await fetch(`/api/media/upload?_t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && Array.isArray(data.files)) setFileList(data.files);
        return;
      }

      // poems, diaries, photos: 토큰 없이 서버 API에서 바로 불러오기 (로컬에서는 정적 JSON 보조)
      let items: any[] = [];
      try {
        // 관리자 비밀번호를 보내면 서버가 비공개(🔒 나만 보기) 항목까지 함께 돌려줍니다.
        const res = await fetch(`/api/content/${type}?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'x-admin-password': getAdminPassword() },
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.items)) {
          items = data.items;
        }
      } catch {
        const fallback = await fetch(`/data/${type}.json?_t=${Date.now()}`);
        if (fallback.ok) items = await fallback.json();
      }

      if (type === 'poems') setPoemList(items);
      else if (type === 'diaries') setDiaryList(items);
      else if (type === 'photos') setPhotoList(items);
    } catch (e: any) {
      console.error('불러오기 실패:', e.message);
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    if (activeTab === 'poem') loadList('poems');
    if (activeTab === 'diary') loadList('diaries');
    if (activeTab === 'photo') loadList('photos');
    if (activeTab === 'signboard') loadList('signboards');
    if (activeTab === 'file') loadList('files');
  }, [activeTab, isAuthenticated]);

  const handleDelete = async (type: 'poems' | 'diaries' | 'photos' | 'signboards', id: number) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    setIsDeleting(`${type}-${id}`);
    try {
      if (type === 'signboards') {
        const res = await fetch(`/api/signboards/${id}`, {
          method: 'DELETE',
          headers: { 'x-admin-password': getAdminPassword() },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '삭제에 실패했습니다.');
        setSignboardList(Array.isArray(data.signboards) ? data.signboards : signboardList.filter((v: any) => v.id !== id));
      } else {
        const res = await fetch(`/api/content/${type}?id=${encodeURIComponent(String(id))}`, {
          method: 'DELETE',
          headers: { 'x-admin-password': getAdminPassword() },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '삭제에 실패했습니다.');
        const updated = Array.isArray(data.items) ? data.items : [];
        if (type === 'poems') setPoemList(updated);
        else if (type === 'diaries') setDiaryList(updated);
        else if (type === 'photos') setPhotoList(updated);
      }
      alert('✅ 삭제되었습니다! 사이트에 즉시 반영됩니다.');
    } catch (e: any) {
      alert('❌ 삭제 실패: ' + e.message);
    } finally {
      setIsDeleting(null);
    }
  };

  // 🔒 나만 보기(비공개) 원클릭 전환 — 목록에서 바로 공개/비공개를 바꿉니다.
  const handleTogglePrivate = async (type: 'poems' | 'diaries' | 'photos', item: any) => {
    const nextPrivate = !(item.isPrivate === true);
    try {
      const res = await fetch(`/api/content/${type}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          id: item.id,
          isPrivate: nextPrivate,
          note: nextPrivate ? '🔒 나만 보기로 전환' : '🔓 전체 공개로 전환',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '설정 변경에 실패했습니다.');
      const updated = Array.isArray(data.items) ? data.items : [];
      if (type === 'poems') setPoemList(updated);
      else if (type === 'diaries') setDiaryList(updated);
      else if (type === 'photos') setPhotoList(updated);
      alert(nextPrivate ? '🔒 나만 보기로 전환되었습니다. 이제 관리자만 볼 수 있습니다.' : '🔓 전체 공개로 전환되었습니다.');
    } catch (e: any) {
      alert('❌ 변경 실패: ' + e.message);
    }
  };

  const handleDeleteFile = async (key: string, name: string) => {
    if (!confirm(`"${name}" 파일을 정말 삭제하시겠습니까?`)) return;
    setIsDeleting(`file-${key}`);
    try {
      const res = await fetch(`/api/media/${encodeURIComponent(key)}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': getAdminPassword() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '파일 삭제에 실패했습니다.');
      setFileList(prev => prev.filter(f => f.key !== key));
      alert('✅ 파일이 삭제되었습니다.');
    } catch (e: any) {
      alert('❌ 삭제 실패: ' + e.message);
    } finally {
      setIsDeleting(null);
    }
  };

  const openEdit = (type: 'poems'|'diaries'|'photos'|'signboards', item: any) => {
    setEditType(type);
    setEditItem(item);
    setEditForm({ 
      title: item.title || '', 
      content: item.content || '', 
      author: item.author || '',
      location: item.location || '',
      meaning: item.meaning || '',
      category: item.category || '현판',
      date: item.date || '',
      isPrivate: item.isPrivate === true
    });
    
    let existing: string[] = [];
    if (type === 'diaries') {
      existing = item.images && item.images.length > 0 ? item.images : (item.image ? [item.image] : []);
    } else if (type === 'photos' || type === 'signboards') {
      existing = item.imageUrls && item.imageUrls.length > 0 ? item.imageUrls : (item.imageUrl ? [item.imageUrl] : []);
    } else {
      existing = item.imageUrl ? [item.imageUrl] : [];
    }
    setEditExistingImages(existing);
    setEditNewImages([]);
    setEditNewImagePreviews([]);
    setEditImage(null);
    setEditExistingVideo(type === 'photos' && typeof item.video === 'string' ? item.video : "");
    if (editNewVideoPreview) URL.revokeObjectURL(editNewVideoPreview);
    setEditNewVideo(null);
    setEditNewVideoPreview("");
    setEditVideoError("");
    if (editVideoRef.current) editVideoRef.current.value = "";
  };

  const handleEdit = async () => {
    if (!editItem || !editType) return;

    // 현판은 토큰 없이 서버 API로 바로 수정
    if (editType === 'signboards') {
      setIsEditing(true);
      try {
        const newImagesDataUrls: string[] = [];
        if (editNewImages && editNewImages.length > 0) {
          for (let i = 0; i < editNewImages.length; i++) {
            const resized = await resizeImage(editNewImages[i], 1400);
            newImagesDataUrls.push(resized.dataUrl);
          }
        }
        const res = await fetch(`/api/signboards/${editItem.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': getAdminPassword(),
          },
          body: JSON.stringify({
            title: editForm.title,
            meaning: editForm.meaning,
            content: editForm.content,
            location: editForm.location,
            author: editForm.author,
            category: editForm.category,
            existingImages: editExistingImages,
            newImages: newImagesDataUrls,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '수정에 실패했습니다.');
        if (Array.isArray(data.signboards)) setSignboardList(data.signboards);
        alert('✅ 수정 완료! 사이트에 즉시 반영되었습니다.');
        setEditItem(null);
        setEditType(null);
      } catch (e: any) {
        alert('❌ 수정 실패: ' + e.message);
      } finally {
        setIsEditing(false);
      }
      return;
    }

    // poems, diaries, photos도 토큰 없이 서버 API로 바로 수정
    setIsEditing(true);
    try {
      let finalImages = [...editExistingImages];

      // 새로 추가된 사진 업로드
      if (editNewImages && editNewImages.length > 0) {
        for (let i = 0; i < editNewImages.length; i++) {
          const file = editNewImages[i];
          const resized = await resizeImage(file, 1400);
          const url = await uploadMediaDataUrl(resized.dataUrl, `${editType}_edit`, file.name);
          finalImages.push(url);
        }
      } else if (editImage) {
        const resized = await resizeImage(editImage, 1400);
        const url = await uploadMediaDataUrl(resized.dataUrl, `${editType}_edit`, editImage.name);
        finalImages = [url];
      }

      // 일상: 동영상 유지·제거·새 동영상 교체
      let finalVideo: string | undefined;
      if (editType === 'photos') {
        if (editNewVideo) {
          const uploaded = await uploadMediaFile(editNewVideo, 'photo_vid');
          finalVideo = uploaded.url;
        } else {
          finalVideo = editExistingVideo;
        }
      }

      const res = await fetch(`/api/content/${editType}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          id: editItem.id,
          title: editForm.title,
          content: editForm.content,
          author: editForm.author,
          location: editForm.location,
          date: editForm.date,
          isPrivate: editForm.isPrivate === true,
          finalImages,
          ...(editType === 'photos' ? { video: finalVideo ?? '' } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '수정에 실패했습니다.');

      const updated = Array.isArray(data.items) ? data.items : [];
      if (editType === 'poems') setPoemList(updated);
      else if (editType === 'diaries') setDiaryList(updated);
      else if (editType === 'photos') setPhotoList(updated);

      if (editNewVideoPreview) URL.revokeObjectURL(editNewVideoPreview);
      setEditNewVideo(null);
      setEditNewVideoPreview("");
      setEditExistingVideo("");

      alert('✅ 수정 완료! 사이트에 즉시 반영되었습니다.');
      setEditItem(null);
      setEditType(null);
    } catch (e: any) {
      alert('❌ 수정 실패: ' + e.message);
    } finally {
      setIsEditing(false);
    }
  };

  const handleDownloadImage = () => {
    if (!poemForm.imageUrl) {
      alert("이미지가 없습니다.");
      return;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = poemForm.imageUrl;

    img.onload = () => {
      // 1:1 고해상도 비율 (1200x1200)
      canvas.width = 1200;
      canvas.height = 1200;

      // 1. 배경 이미지 그리기 (비율에 맞춰 채우기)
      const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
      const x = (canvas.width - img.width * scale) / 2;
      const y = (canvas.height - img.height * scale) / 2;
      ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

      // 2. 어둡기 오버레이 적용
      ctx.fillStyle = `rgba(0, 0, 0, ${poemForm.opacity / 100})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 3. 텍스트 설정
      ctx.fillStyle = poemForm.fontColor || "white";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      
      // 줄바꿈 처리
      const lines = poemForm.content.split('\n');
      const baseFontSize = poemForm.fontSize || 24;
      const fontSize = baseFontSize * 1.5; // 캔버스 1200 크기에 맞게 스케일업
      const lineHeight = fontSize * 1.6;
      const totalHeight = lines.length * lineHeight;
      let startY = (canvas.height - totalHeight) / 2;

      // 캔버스는 CSS 변수를 읽지 못하므로 실제 서체 이름을 적습니다. (사이트 명조 = Chamnong Serif)
      let fontName = '"Chamnong Serif", "Noto Serif KR", serif';
      if (poemForm.fontFamily?.includes("geist-sans") || poemForm.fontFamily?.includes("system-ui")) fontName = "sans-serif";

      ctx.font = `500 ${fontSize}px ${fontName}`;
      lines.forEach((line, i) => {
        ctx.fillText(line, canvas.width / 2, startY + (i * lineHeight) + (lineHeight / 2));
      });

      // 4. 작가 정보 (하단)
      if (poemForm.author) {
        ctx.font = `400 24px ${fontName}`;
        ctx.fillText(`${poemForm.author}`, canvas.width / 2, canvas.height - 100);
      }

      // 5. 다운로드 실행
      const link = document.createElement('a');
      link.download = `chamnongkkun_poem_${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    
    img.onerror = () => {
      alert("이미지를 불러오는 데 실패했습니다. 외부 이미지의 경우 보안 정책에 의해 다운로드가 제한될 수 있습니다.");
    };
  };

  const POEM_PRESETS = [
    { name: "물방울", url: "https://images.unsplash.com/photo-1444090542259-0af8fa96557e?auto=format&fit=crop&q=80&w=1000" },
    { name: "고요한 숲", url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&q=80&w=1000" },
    { name: "바다의 아침", url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1000" },
    { name: "밤하늘 은하수", url: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&q=80&w=1000" },
    { name: "봄 벚꽃", url: "https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&q=80&w=1000" },
    { name: "연꽃 만개", url: "https://images.unsplash.com/photo-1502675135487-e971002a6adb?auto=format&fit=crop&q=80&w=1000" },
    { name: "들꽃 벌판", url: "https://images.unsplash.com/photo-1465146344425-f00d5f5c8f07?auto=format&fit=crop&q=80&w=1000" },
  ];

  // --- 농부일기 올리기 관련 상태 ---
  // date: 일기를 쓴 날. 비워 두면 오늘 날짜로 저장됩니다.
  const [diaryForm, setDiaryForm] = useState({ title: "", content: "", date: todayKst(), isPrivate: false });
  const [diaryImages, setDiaryImages] = useState<FileList | null>(null);
  const [diaryVideo, setDiaryVideo] = useState<File | null>(null);
  const [diaryPreviewImages, setDiaryPreviewImages] = useState<string[]>([]);
  const [diaryPreviewVideo, setDiaryPreviewVideo] = useState<string>("");
  const [isDiarySubmitting, setIsDiarySubmitting] = useState(false);

  const diaryImageInputRef = useRef<HTMLInputElement>(null);
  const diaryVideoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePoemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPoemSubmitting(true);
    try {
      let finalImageUrl = poemForm.imageUrl;

      // 로컬/모바일에서 선택한 배경 이미지(Base64)인 경우 토큰 없이 바로 서버 업로드
      if (finalImageUrl && finalImageUrl.startsWith("data:image")) {
        finalImageUrl = await uploadMediaDataUrl(finalImageUrl, 'poem_bg', 'poem_bg.jpg');
      }

      const res = await fetch('/api/content/poems', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          ...poemForm,
          imageUrl: finalImageUrl,
          isPrivate: poemPrivate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '시 등록에 실패했습니다.');
      if (Array.isArray(data.items)) setPoemList(data.items);
      alert("✅ 시가 성공적으로 등록되었습니다! 사이트에 바로 반영됩니다.");
      setPoemForm({ ...poemForm });
      setPoemPrivate(false);
    } catch (e: any) {
      alert("❌ 오류: " + e.message);
    } finally {
      setIsPoemSubmitting(false);
    }
  };

  // ✅ 완성 이미지 파일 시 등록 핸들러 (토큰 없이 바로 등록)
  const handleImagePoemSubmit = async () => {
    if (!imageUploadFile) return alert('이미지 파일을 선택해주세요.');
    setIsImageUploading(true);
    try {
      const resized = await resizeImage(imageUploadFile, 1400);
      const uploadedUrl = await uploadMediaDataUrl(resized.dataUrl, 'poem_img', imageUploadFile.name);

      const res = await fetch('/api/content/poems', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          author: imageUploadForm.author,
          imageUrl: uploadedUrl,
          opacity: 0,
          type: 'image',
          isPrivate: poemPrivate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '등록에 실패했습니다.');
      if (Array.isArray(data.items)) setPoemList(data.items);
      alert('✅ 완성 이미지 시가 등록되었습니다! 사이트에 바로 반영됩니다.');
      setImageUploadForm({ author: '박노해 시인' });
      setImageUploadFile(null);
      setImagePreview('');
      setPoemPrivate(false);
      if (imageUploadInputRef.current) imageUploadInputRef.current.value = '';
    } catch (e: any) {
      alert('❌ 오류: ' + e.message);
    } finally {
      setIsImageUploading(false);
    }
  };

  const clearPhotoVideo = () => {
    if (photoVideoPreview) URL.revokeObjectURL(photoVideoPreview);
    setPhotoVideoFile(null);
    setPhotoVideoPreview("");
    setPhotoVideoError("");
    if (photoVideoInputRef.current) photoVideoInputRef.current.value = "";
  };

  const handlePhotoVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoVideoError("");
    if (file.type && !file.type.startsWith('video/')) {
      setPhotoVideoError('동영상 파일만 고를 수 있어요. (mp4, mov 등)');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setPhotoVideoError(`영상 파일이 ${formatVideoSize(file.size)}로 너무 커서 올릴 수 없어요. 24MB 이하로 줄여서 다시 골라주세요.`);
      return;
    }
    if (photoVideoPreview) URL.revokeObjectURL(photoVideoPreview);
    setPhotoVideoFile(file);
    setPhotoVideoPreview(URL.createObjectURL(file));
  };

  const handlePhotoSubmit = async () => {
    if (photoImageFiles.length === 0 && !photoVideoFile) {
      return alert('사진이나 동영상을 1개 이상 선택해주세요.');
    }
    if (photoVideoFile && photoVideoFile.size > MAX_VIDEO_BYTES) {
      return alert('동영상은 24MB 이하만 올릴 수 있습니다.');
    }
    setIsPhotoUploading(true);
    setPhotoUploadProgress(photoImageFiles.length > 0 ? `0 / ${photoImageFiles.length}장 준비 중...` : '동영상 준비 중...');
    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < photoImageFiles.length; i++) {
        const file = photoImageFiles[i];
        setPhotoUploadProgress(`${i + 1} / ${photoImageFiles.length}장 업로드 중...`);
        const resized = await resizeImage(file, 1400);
        const url = await uploadMediaDataUrl(resized.dataUrl, 'photo', file.name);
        uploadedUrls.push(url);
      }

      let videoUrl = "";
      if (photoVideoFile) {
        setPhotoUploadProgress('동영상 업로드 중...');
        const uploaded = await uploadMediaFile(photoVideoFile, 'photo_vid');
        videoUrl = uploaded.url;
      }

      setPhotoUploadProgress('일상 기록 저장 중...');
      const trimmedContent = photoWithText ? photoForm.content.trim() : "";
      const res = await fetch('/api/content/photos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          title: photoForm.title,
          content: trimmedContent,
          imageUrl: uploadedUrls[0] || "",
          imageUrls: uploadedUrls,
          video: videoUrl,
          location: photoForm.location || "",
          isPrivate: photoForm.isPrivate === true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '등록에 실패했습니다.');
      if (Array.isArray(data.items)) setPhotoList(data.items);
      const mediaLabel = [
        uploadedUrls.length > 0 ? `사진 ${uploadedUrls.length}장` : '',
        videoUrl ? '동영상 1개' : '',
      ].filter(Boolean).join(' + ');
      alert(`✅ 일상 ${mediaLabel}${trimmedContent ? '과 글이' : '이'} 등록되었습니다! 사이트에 바로 반영됩니다.`);
      setPhotoForm({ title: "", location: "", content: "", isPrivate: false });
      setPhotoWithText(false);
      setPhotoImageFiles([]);
      photoPreviews.forEach(url => URL.revokeObjectURL(url));
      setPhotoPreviews([]);
      if (photoImageInputRef.current) photoImageInputRef.current.value = "";
      clearPhotoVideo();
    } catch (e: any) {
      alert('❌ 오류: ' + e.message);
    } finally {
      setIsPhotoUploading(false);
      setPhotoUploadProgress("");
    }
  };

  // 수정 모달: 새 동영상 선택 / 취소
  const handleEditVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setEditVideoError("");
    if (file.type && !file.type.startsWith('video/')) {
      setEditVideoError('동영상 파일만 고를 수 있어요. (mp4, mov 등)');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setEditVideoError(`영상 파일이 ${formatVideoSize(file.size)}로 너무 커서 올릴 수 없어요. 24MB 이하로 줄여서 다시 골라주세요.`);
      return;
    }
    if (editNewVideoPreview) URL.revokeObjectURL(editNewVideoPreview);
    setEditNewVideo(file);
    setEditNewVideoPreview(URL.createObjectURL(file));
  };

  const clearEditNewVideo = () => {
    if (editNewVideoPreview) URL.revokeObjectURL(editNewVideoPreview);
    setEditNewVideo(null);
    setEditNewVideoPreview("");
    setEditVideoError("");
    if (editVideoRef.current) editVideoRef.current.value = "";
  };

  // 일상 사진 개별 삭제 / 순서 변경 도우미
  const removePhotoFileAt = (idx: number) => {
    const targetUrl = photoPreviews[idx];
    if (targetUrl) URL.revokeObjectURL(targetUrl);
    setPhotoImageFiles(prev => prev.filter((_, i) => i !== idx));
    setPhotoPreviews(prev => prev.filter((_, i) => i !== idx));
  };

  const movePhotoFile = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= photoImageFiles.length) return;
    setPhotoImageFiles(prev => {
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
    setPhotoPreviews(prev => {
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  // ✅ 현판과 글씨 이야기 등록 핸들러 (토큰 없이 바로 등록 & 즉시 반영)
  const handleSignboardSubmit = async () => {
    if (!signboardImageFiles || signboardImageFiles.length === 0) return alert('현판 사진 파일을 1장 이상 선택해주세요.');
    if (!signboardForm.title.trim()) return alert('현판 글씨(제목)를 입력해주세요.');
    if (!signboardForm.content.trim()) return alert('상세 설명을 입력해주세요.');

    setIsSignboardUploading(true);
    try {
      const resizedImages: string[] = [];
      for (let i = 0; i < signboardImageFiles.length; i++) {
        const resized = await resizeImage(signboardImageFiles[i], 1400);
        resizedImages.push(resized.dataUrl);
      }

      const res = await fetch('/api/signboards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          title: signboardForm.title.trim(),
          meaning: signboardForm.meaning.trim(),
          content: signboardForm.content.trim(),
          location: signboardForm.location.trim(),
          author: signboardForm.author.trim(),
          category: signboardForm.category || '현판',
          images: resizedImages,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '등록에 실패했습니다.');

      if (Array.isArray(data.signboards)) {
        setSignboardList(data.signboards);
      } else {
        await loadList('signboards');
      }

      alert('✅ 현판 이야기가 등록되었습니다! 지금 바로 사이트에서 확인하실 수 있어요.');

      setSignboardForm({
        title: "",
        meaning: "",
        content: "",
        location: "",
        author: "",
        category: "현판",
      });
      setSignboardImageFiles(null);
      signboardPreviews.forEach(url => URL.revokeObjectURL(url));
      setSignboardPreviews([]);
      if (signboardImageInputRef.current) signboardImageInputRef.current.value = "";
    } catch (e: any) {
      alert('❌ 오류: ' + e.message);
    } finally {
      setIsSignboardUploading(false);
    }
  };

  const handleDiaryImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setDiaryImages(e.target.files);
      const urls = Array.from(e.target.files).map(file => URL.createObjectURL(file));
      setDiaryPreviewImages(urls);
    }
  };

  const handleDiaryVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setDiaryVideo(file);
      setDiaryPreviewVideo(URL.createObjectURL(file));
    }
  };

  const handleDiarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diaryForm.title.trim()) return alert("일기 제목을 입력해주세요.");
    setIsDiarySubmitting(true);
    try {
      let imagePath = "";
      const uploadedImagePaths: string[] = [];
      if (diaryImages && diaryImages.length > 0) {
        for (let i = 0; i < diaryImages.length; i++) {
          const file = diaryImages[i];
          const resized = await resizeImage(file, 1400);
          const fullPath = await uploadMediaDataUrl(resized.dataUrl, 'diary', file.name);
          uploadedImagePaths.push(fullPath);
          if (i === 0) imagePath = fullPath;
        }
      }
      let videoUrl = "";
      if (diaryVideo) {
        const uploaded = await uploadMediaFile(diaryVideo, 'diary_vid');
        videoUrl = uploaded.url;
      }

      const res = await fetch('/api/content/diaries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': getAdminPassword(),
        },
        body: JSON.stringify({
          title: diaryForm.title.trim(),
          content: diaryForm.content,
          date: diaryForm.date || todayKst(),
          image: imagePath,
          images: uploadedImagePaths,
          video: videoUrl,
          isPrivate: diaryForm.isPrivate === true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '일기 등록에 실패했습니다.');
      if (Array.isArray(data.items)) setDiaryList(data.items);
      alert("✅ 농부일기가 등록되었습니다! 사이트에 바로 반영됩니다.");
      setDiaryForm({ title: "", content: "", date: todayKst(), isPrivate: false });
      setDiaryImages(null);
      setDiaryVideo(null);
      if (diaryImageInputRef.current) diaryImageInputRef.current.value = "";
      if (diaryVideoInputRef.current) diaryVideoInputRef.current.value = "";
    } catch (e: any) {
      alert("❌ 오류: " + e.message);
    } finally {
      setIsDiarySubmitting(false);
      diaryPreviewImages.forEach(url => URL.revokeObjectURL(url));
      if (diaryPreviewVideo) URL.revokeObjectURL(diaryPreviewVideo);
      setDiaryPreviewImages([]);
      setDiaryPreviewVideo("");
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return alert("파일을 선택해주세요.");
    setIsUploading(true);
    setUploadMessage("전송 중...");
    try {
      const customName = uploadPath.trim() ? uploadPath.trim().split('/').pop() : undefined;
      const uploaded = await uploadMediaFile(uploadFile, 'file', customName);
      setUploadMessage(`✅ 업로드 완료! 주소: ${window.location.origin}${uploaded.url}`);
      setUploadFile(null);
      setUploadPath("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      await loadList('files');
    } catch (error: any) {
      setUploadMessage(`❌ 실패: ${error.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  // 이미지를 최대 maxWidth 픽셀로 리사이즈해서 dataURL로 반환
  const resizeImage = (file: File, maxWidth: number): Promise<{dataUrl: string, size: number, width: number, height: number}> => {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(url);
        resolve({ dataUrl, size: Math.round(dataUrl.length * 0.75), width: w, height: h });
      };
      img.src = url;
    });
  };

  const handleLocalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const originalKB = (file.size / 1024).toFixed(0);
      const resized = await resizeImage(file, 1200);
      setPoemForm({ ...poemForm, imageUrl: resized.dataUrl });
      setImageInfo({
        original: `${originalKB}KB`,
        resized: `${(resized.size / 1024).toFixed(0)}KB`,
        w: resized.width,
        h: resized.height,
      });
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4 font-sans">
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-sm space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-black text-gray-800 tracking-tight">참농꾼 마스터 센터</h1>
            <p className="text-gray-400 text-xs mt-2 font-bold uppercase tracking-widest">Administrator Login</p>
          </div>
          <div className="relative">
            <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="PASSWORD" className="w-full border-2 border-gray-100 rounded-2xl px-6 py-4 pr-14 outline-none focus:border-orange-500 transition-all font-bold" autoFocus />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors text-xl select-none" tabIndex={-1}>
              {showPassword ? "🙈" : "👁️"}
            </button>
          </div>
          <button type="submit" disabled={isLoggingIn} className="w-full bg-orange-500 text-white font-black py-4 rounded-2xl hover:bg-orange-600 shadow-xl shadow-orange-200 transition-all disabled:opacity-60 disabled:cursor-wait">{isLoggingIn ? "확인 중..." : "접속하기"}</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6] flex flex-col font-sans">
      <header className="bg-white px-4 md:px-8 py-3 shadow-sm flex justify-between items-center border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center text-white font-black">M</div>
          <h1 className="font-black text-base md:text-lg text-gray-800 tracking-tighter uppercase">Master Center</h1>
        </div>
        <div className="flex gap-2 md:gap-4 items-center">
          <a
            href="/apps?admin=1"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs md:text-sm font-bold text-orange-600 hover:text-orange-700 bg-orange-50 px-3 py-1.5 rounded-xl border border-orange-200 transition-all flex items-center gap-1"
          >
            🧩 앱 놀이터/업로드
          </a>
          <button onClick={() => {
            localStorage.removeItem("CHAMNONG_ADMIN_SESSION");
            setIsAuthenticated(false);
          }} className="text-xs md:text-sm font-bold text-red-400 hover:text-red-600 transition-colors px-2 py-1">로그아웃</button>
        </div>
      </header>

      <div className="bg-white/60 backdrop-blur-xl border-b border-gray-100 px-2 md:px-8 py-0 flex overflow-x-auto">
        {(["poem", "diary", "photo", "signboard", "file"] as const).map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); window.location.hash = tab; }} className={`py-3 px-3 md:px-0 md:mr-8 text-xs md:text-xs font-black uppercase tracking-widest transition-all relative whitespace-nowrap ${activeTab === tab ? "text-orange-600" : "text-gray-400 hover:text-gray-600"}`}>
            {tab === "poem" ? "📝 시 등록" : tab === "diary" ? "📔 일기" : tab === "photo" ? "📸 나의 일상" : tab === "signboard" ? "🖌️ 현판·글씨" : "📂 파일"}
            {activeTab === tab && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-orange-600 rounded-full" />}
          </button>
        ))}
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto p-3 md:p-8 space-y-6 md:space-y-12 pb-24">
        
        {activeTab === "poem" && (
          <>
          {/* 모드 전환 탭 */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => { setPoemMode('design'); setPoemSubTab('form'); }}
              className={`flex-1 py-3 rounded-2xl text-xs font-black transition-all ${
                poemMode === 'design'
                  ? 'bg-orange-600 text-white shadow-lg shadow-orange-200'
                  : 'bg-white text-gray-400 border border-gray-100 hover:bg-gray-50'
              }`}
            >
              🎨 직접 디자인하기
            </button>
            <button
              onClick={() => { setPoemMode('upload'); setPoemSubTab('form'); }}
              className={`flex-1 py-3 rounded-2xl text-xs font-black transition-all ${
                poemMode === 'upload'
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-200'
                  : 'bg-white text-gray-400 border border-gray-100 hover:bg-gray-50'
              }`}
            >
              🖼️ 완성 이미지 올리기
            </button>
          </div>

          {/* 모바일 전용 작성 / 미리보기 전환 서브 탭 (lg 미만에서만 표시) */}
          <div className="flex bg-white rounded-2xl p-1 border border-gray-100 mb-6 lg:hidden shadow-sm">
            <button
              onClick={() => setPoemSubTab('form')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                poemSubTab === 'form'
                  ? 'bg-orange-50 text-orange-600 font-black'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              ✍️ 정보 작성하기
            </button>
            <button
              onClick={() => setPoemSubTab('preview')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all relative ${
                poemSubTab === 'preview'
                  ? 'bg-orange-50 text-orange-600 font-black'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              👁️ 미리보기 & 등록
            </button>
          </div>

          {/* ===== 완성 이미지 업로드 폼 ===== */}
          {poemMode === 'upload' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
                  {/* 모바일 탭 상태에 맞춰 보이기/숨기기 */}
                  <div className={`${poemSubTab === 'form' ? 'block' : 'hidden'} lg:block bg-white p-5 md:p-8 rounded-[24px] lg:rounded-3xl shadow-xl border border-gray-100 space-y-6`}>
                    <div>
                      <h2 className="text-xl lg:text-2xl font-black text-gray-800 tracking-tighter">완성 이미지 등록</h2>
                      <p className="text-gray-400 text-xs font-bold mt-1">밖에서 만든 시 카드 이미지를 그대로 올릴 수 있어요</p>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">작가 / 출처</label>
                        <input
                          type="text"
                          value={imageUploadForm.author}
                          onChange={e => setImageUploadForm({...imageUploadForm, author: e.target.value})}
                          placeholder="박노해 시인"
                          className="w-full border-2 border-gray-100 rounded-2xl px-5 py-4 outline-none focus:border-purple-500 transition-all"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">이미지 파일 선택 (필수)</label>
                        <input
                          type="file"
                          accept="image/*"
                          ref={imageUploadInputRef}
                          className="w-full text-xs text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 cursor-pointer"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setImageUploadFile(file);
                            const url = URL.createObjectURL(file);
                            setImagePreview(url);
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 완성 이미지 프리뷰 + 등록 버튼 */}
                  <div className={`${poemSubTab === 'preview' ? 'block' : 'hidden'} lg:block lg:sticky lg:top-12 space-y-6`}>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-purple-600 animate-pulse"></span>
                      <span className="text-xs font-black text-gray-400 uppercase tracking-widest">완성 이미지 미리보기</span>
                    </div>
                    
                    <div className="bg-white p-5 rounded-[24px] lg:rounded-3xl shadow-2xl border border-gray-100 font-serif">
                      <div className="mb-4 flex justify-between items-center text-xs text-gray-400 font-bold uppercase tracking-widest">
                        <span>{new Date().toLocaleDateString('ko-KR')}</span>
                        <span>출처: {imageUploadForm.author || "작가 미상"}</span>
                      </div>
                      
                      <div className="relative w-full rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 aspect-square lg:aspect-auto lg:min-h-[400px] h-[300px] lg:h-auto">
                        {imagePreview ? (
                          <img src={imagePreview} alt="미리보기" className="w-full h-full object-contain" />
                        ) : (
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-300">
                            <span className="text-4xl mb-2">🖼️</span>
                            <p className="text-xs font-bold">이미지를 선택하면 여기에 표시됩니다</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <label className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-3 cursor-pointer transition-all ${poemPrivate ? 'border-amber-300 bg-amber-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'}`}>
                      <input type="checkbox" checked={poemPrivate} onChange={e => setPoemPrivate(e.target.checked)} className="mt-0.5 w-5 h-5 accent-amber-600 cursor-pointer shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-black text-gray-800">🔒 나만 보기(비공개)</span>
                        <span className="block text-xs text-gray-500 mt-0.5">체크하면 관리자로 로그인했을 때만 보이고, 일반 방문자 화면과 공유 링크에서 숨겨집니다.</span>
                      </span>
                    </label>

                    <button
                      onClick={handleImagePoemSubmit}
                      disabled={isImageUploading || !imageUploadFile}
                      className="w-full bg-purple-600 text-white font-black py-4.5 rounded-[20px] hover:bg-purple-700 shadow-xl shadow-purple-100 transition-all text-base disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                    >
                      {isImageUploading ? '업로드 중... ⏳' : '🚀 완성 이미지 등록하기'}
                    </button>
                    
                    <p className="text-center text-xs text-gray-400 font-medium italic">※ 실제 사이트에서는 위 이미지가 크게 노출됩니다.</p>
                  </div>
              </div>
          )}

          {/* ===== 디자인 모드 폼 ===== */}
          {poemMode === 'design' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
            {/* 설정 영역 */}
            <div className={`${poemSubTab === 'form' ? 'block' : 'hidden'} lg:block bg-white p-5 md:p-6 rounded-[24px] lg:rounded-3xl shadow-xl border border-gray-100 space-y-5`}>
              <div className="space-y-1">
                <h2 className="text-xl lg:text-2xl font-black text-gray-800 tracking-tighter">🎨 시 직접 디자인하기</h2>
                <p className="text-gray-400 text-xs font-bold uppercase tracking-widest italic">Walking Reading Poem Designer</p>
              </div>

              <div className="space-y-5">
                {/* 1. 기본 내용 입력 */}
                <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100 space-y-3">
                  <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">📝 기본 정보</h3>
                  
                  <div>
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">오늘의 싯구</label>
                    <textarea 
                      value={poemForm.content} 
                      onChange={e => setPoemForm({...poemForm, content: e.target.value})} 
                      rows={3} 
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 bg-white focus:border-orange-500 transition-all font-serif text-sm leading-relaxed outline-none" 
                      placeholder="적게 소유하고 깊게 사랑하라"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">작가 / 출처</label>
                    <input 
                      type="text" 
                      value={poemForm.author} 
                      onChange={e => setPoemForm({...poemForm, author: e.target.value})} 
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 bg-white focus:border-orange-500 outline-none font-bold text-xs transition-all" 
                      placeholder="박노해 시인" 
                    />
                  </div>
                </div>

                {/* 2. 배경 이미지 설정 */}
                <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100 space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">🖼️ 배경 이미지</h3>
                    <label className="text-xs font-black text-orange-600 bg-orange-50 hover:bg-orange-100 px-2.5 py-0.5 rounded-full cursor-pointer transition-colors">
                      📤 내 PC에서 올리기
                      <input type="file" onChange={handleLocalImageUpload} className="hidden" accept="image/*" />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {POEM_PRESETS.map(preset => (
                      <button 
                        key={preset.name} 
                        type="button"
                        onClick={() => setPoemForm({...poemForm, imageUrl: preset.url})} 
                        className={`px-1.5 py-2 rounded-lg border text-xs font-bold transition-all truncate ${poemForm.imageUrl === preset.url ? 'bg-orange-600 border-orange-600 text-white shadow-md' : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50'}`}
                        title={preset.name}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. 세부 꾸미기 토글 버튼 */}
                <button
                  type="button"
                  onClick={() => setShowAdvancedStyles(!showAdvancedStyles)}
                  className="w-full py-2.5 px-3 rounded-lg border border-gray-200 text-xs font-bold text-gray-500 hover:bg-gray-50 transition-all flex items-center justify-between"
                >
                  <span>🎨 글꼴, 크기, 색상, 어둡기 세부 설정</span>
                  <span>{showAdvancedStyles ? "접기 ▲" : "펼치기 ▼"}</span>
                </button>

                {/* 4. 세부 꾸미기 영역 */}
                {showAdvancedStyles && (
                  <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100 space-y-4 animate-fadeIn">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">글꼴 선택</label>
                        <select 
                          value={poemForm.fontFamily} 
                          onChange={e => setPoemForm({...poemForm, fontFamily: e.target.value})} 
                          className="w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white outline-none focus:border-orange-500 transition-all text-xs font-bold"
                        >
                          <option value="var(--font-nanum-myeongjo), serif">명조체 (감성적인 느낌)</option>
                          <option value="var(--font-geist-sans), sans-serif">고딕체 (깔끔한 느낌)</option>
                          <option value="system-ui, sans-serif">기본체 (모던한 느낌)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">글자 색상</label>
                        <div className="flex items-center gap-2">
                          <input 
                            type="color" 
                            value={poemForm.fontColor} 
                            onChange={e => setPoemForm({...poemForm, fontColor: e.target.value})} 
                            className="w-7 h-7 rounded cursor-pointer border border-gray-200 p-0" 
                          />
                          <span className="text-xs font-mono font-bold text-gray-500 uppercase">{poemForm.fontColor}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between items-center mb-0.5">
                          <label className="text-xs font-black text-gray-400 uppercase tracking-widest block">글자 크기</label>
                          <span className="text-xs font-black text-orange-600">{poemForm.fontSize}px</span>
                        </div>
                        <input 
                          type="range" 
                          min="16" 
                          max="60" 
                          value={poemForm.fontSize} 
                          onChange={e => setPoemForm({...poemForm, fontSize: parseInt(e.target.value)})} 
                          className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-600" 
                        />
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-0.5">
                          <label className="text-xs font-black text-gray-400 uppercase tracking-widest block">배경 어둡기</label>
                          <span className="text-xs font-black text-orange-600">{poemForm.opacity}%</span>
                        </div>
                        <input 
                          type="range" 
                          min="0" 
                          max="90" 
                          value={poemForm.opacity} 
                          onChange={e => setPoemForm({...poemForm, opacity: parseInt(e.target.value)})} 
                          className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-600" 
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 프리뷰 + 등록 버튼 영역 */}
            <div className={`${poemSubTab === 'preview' ? 'block' : 'hidden'} lg:block lg:sticky lg:top-12 space-y-4`}>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-600 animate-pulse"></span>
                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">실제 사이트 미리보기</span>
              </div>

              {/* 미리보기 카드 */}
              <div
                className="relative w-full overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] min-h-[300px] lg:min-h-[450px]"
                style={{
                  borderRadius: "24px",
                  background: poemForm.imageUrl ? undefined : "#1a1a1a",
                }}
              >
                {poemForm.imageUrl && (
                  <img
                    src={poemForm.imageUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ backgroundColor: `rgba(0,0,0,${poemForm.opacity / 100})` }}
                />
                <div className="absolute top-4 left-4 text-xs text-white/60 font-bold tracking-widest">{new Date().toLocaleDateString('ko-KR')}</div>
                <div className="absolute top-4 right-4 text-xs text-white/60 font-bold tracking-widest">출처 : {poemForm.author}</div>
                
                <div className="relative z-10 flex flex-col items-center justify-center px-6 py-10 text-center text-white min-h-[300px] lg:min-h-[450px]">
                  <div className="space-y-3 w-full">
                    {(poemForm.content || "").split("\n").map((line, idx) => (
                      <p key={idx} className="font-bold leading-relaxed drop-shadow-[0_3px_6px_rgba(0,0,0,0.4)]" style={{ wordBreak: "keep-all", fontSize: `${poemForm.fontSize || 24}px`, color: poemForm.fontColor || "#ffffff", fontFamily: poemForm.fontFamily || "var(--font-nanum-myeongjo), serif" }}>
                        {line || "\u00A0"}
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              {/* 시 등록하기 및 이미지 다운로드 버튼 */}
              <div className="space-y-2.5">
                <label className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-3 cursor-pointer transition-all ${poemPrivate ? 'border-amber-300 bg-amber-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'}`}>
                  <input type="checkbox" checked={poemPrivate} onChange={e => setPoemPrivate(e.target.checked)} className="mt-0.5 w-5 h-5 accent-amber-600 cursor-pointer shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-gray-800">🔒 나만 보기(비공개)</span>
                    <span className="block text-xs text-gray-500 mt-0.5">체크하면 관리자로 로그인했을 때만 보이고, 일반 방문자 화면과 공유 링크에서 숨겨집니다.</span>
                  </span>
                </label>
                <button 
                  onClick={handlePoemSubmit} 
                  disabled={isPoemSubmitting} 
                  className="group relative w-full overflow-hidden bg-orange-600 text-white font-black py-3.5 rounded-xl hover:bg-orange-700 shadow-lg shadow-orange-100 transition-all active:scale-[0.98]"
                >
                  <div className="relative z-10 flex items-center justify-center gap-2 text-sm">
                    <span>{isPoemSubmitting ? "⏳" : "🚀"}</span>
                    <span>{isPoemSubmitting ? "등록 중..." : "이 디자인으로 시 등록하기"}</span>
                  </div>
                </button>

                <button 
                  onClick={handleDownloadImage} 
                  className="w-full bg-slate-800 text-white font-black py-3 rounded-xl hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-xs"
                >
                  <span>💾</span>
                  <span>이 디자인을 이미지 파일로 내려받기</span>
                </button>
              </div>

              {/* 이미지 리사이즈 정보 */}
              {imageInfo && (
                <div className="bg-orange-50/50 rounded-xl p-3 text-xs border border-orange-100 flex items-center justify-between">
                  <span className="font-bold text-orange-600 uppercase tracking-widest text-xs">Optimized: {imageInfo.resized}</span>
                  <span className="text-gray-400 italic">Original: {imageInfo.original}</span>
                </div>
              )}
            </div>
          </div>
          )}

          {/* 시 목록 + 삭제 */}
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-100 mt-8">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-base font-serif font-black text-gray-800 tracking-tighter italic">📜 등록된 시 (총 {poemList.length}편)</h3>
              <button onClick={() => loadList('poems')} className="px-6 py-2.5 bg-orange-50 text-orange-600 rounded-2xl text-xs font-black hover:bg-orange-100 transition-all shadow-sm">🔄 목록 새로고침</button>
            </div>
            {listLoading ? <p className="text-orange-500 text-sm text-center py-8 animate-pulse">불러오는 중...</p> : poemList.length === 0 ? <p className="text-gray-300 text-sm text-center py-8">토큰 없이 바로 관리 · 아직 등록된 항목이 없습니다</p> : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {poemList.map((p: any) => (
                  <div key={p.id} className="group bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                    {/* 1. 제목 (있을 때만 표시) */}
                    <div className="px-5 py-3 h-12 flex items-center gap-2 border-b border-gray-50">
                      <p className="font-black text-sm text-gray-800 truncate">
                        {p.title || ''}
                      </p>
                      {p.isPrivate === true && (
                        <span className="ml-auto shrink-0 text-xs font-black text-amber-800 bg-amber-100 border border-amber-300/70 px-2 py-0.5 rounded-full">🔒 나만 보기</span>
                      )}
                    </div>

                    {/* 2. 내용 (배경과 함께 미리보기) */}
                    <div className="relative aspect-[4/3] overflow-hidden bg-gray-900">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-60" />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-black" />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center p-4">
                        <p className="text-white text-xs md:text-xs font-serif leading-relaxed text-center line-clamp-4 drop-shadow-md">
                          {p.content}
                        </p>
                      </div>
                    </div>

                    {/* 3. 정보 (시인 : 등록일) */}
                    <div className="p-4 bg-white space-y-3">
                      <div className="flex justify-between items-center">
                        <p className="text-xs font-bold text-gray-400">
                          {p.author} : {p.date}
                        </p>
                        {p.editHistory && <span className="text-xs text-blue-400 bg-blue-50 px-2 py-0.5 rounded-full font-bold">✏️ 수정됨</span>}
                      </div>

                      {/* 4. 비공개 전환 / 수정 / 삭제 버튼 */}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePrivate('poems', p)}
                          className={`flex-1 py-3 text-xs font-black rounded-2xl border transition-all ${p.isPrivate === true ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' : 'bg-gray-50 text-gray-600 border-transparent hover:bg-amber-50 hover:text-amber-800 hover:border-amber-100'}`}
                          title={p.isPrivate === true ? '전체 공개로 전환' : '나만 보기로 전환'}
                        >
                          {p.isPrivate === true ? '🔓 공개' : '🔒 나만 보기'}
                        </button>
                        <button 
                          onClick={() => openEdit('poems', p)} 
                          className="flex-1 py-3 bg-gray-50 text-gray-700 text-xs font-black rounded-2xl hover:bg-blue-50 hover:text-blue-600 transition-all border border-transparent hover:border-blue-100"
                        >
                          수정하기
                        </button>
                        <button 
                          onClick={() => handleDelete('poems', p.id)} 
                          disabled={isDeleting === `poems-${p.id}`} 
                          className="flex-1 py-3 bg-gray-50 text-red-400 text-xs font-black rounded-2xl hover:bg-red-50 transition-all border border-transparent hover:border-red-100"
                        >
                          {isDeleting === `poems-${p.id}` ? '삭제중...' : '삭제'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </>
        )}

        {activeTab === "diary" && (
          <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            {/* 설정 영역 */}
            <div className="bg-white p-6 md:p-10 rounded-3xl shadow-xl border border-gray-100 space-y-10">
              <div className="space-y-2">
                <h2 className="text-3xl font-black text-gray-800 tracking-tighter">농부의 크로니클 등록</h2>
                <p className="text-gray-400 text-xs font-bold uppercase tracking-widest italic">Farmer's Chronicle Entry</p>
              </div>

              <form onSubmit={handleDiarySubmit} className="space-y-8">
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 block">📅 일기 날짜 (기본값: 오늘)</label>
                  <input
                    type="date"
                    value={diaryForm.date}
                    onChange={e => setDiaryForm({ ...diaryForm, date: e.target.value })}
                    className="w-full border-2 border-gray-50 rounded-[20px] px-6 py-4 bg-gray-50 focus:border-green-600 focus:bg-white outline-none font-bold transition-all"
                  />
                  <p className="text-xs text-gray-400 mt-2">농사일 날짜와 등록일이 다를 때 여기서 바꿔 주세요. 비워 두면 오늘 날짜로 저장됩니다.</p>
                </div>

                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 block">글 제목</label>
                  <input type="text" value={diaryForm.title} onChange={e => setDiaryForm({...diaryForm, title: e.target.value})} placeholder="예: 감자 수확하는 날" className="w-full border-2 border-gray-50 rounded-[20px] px-6 py-4 bg-gray-50 focus:border-green-600 focus:bg-white outline-none font-bold transition-all" />
                </div>
                
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 block">오늘의 기록</label>
                  <textarea value={diaryForm.content} onChange={e => setDiaryForm({...diaryForm, content: e.target.value})} rows={10} placeholder="오늘의 기록을 남겨주세요." className="w-full border-2 border-gray-50 rounded-[20px] px-6 py-4 bg-gray-50 focus:border-green-600 focus:bg-white outline-none leading-relaxed transition-all"></textarea>
                </div>
                
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">📷 사진 선택</label>
                    <input type="file" multiple ref={diaryImageInputRef} onChange={handleDiaryImagesChange} className="w-full text-xs text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-green-50 file:text-green-700 hover:file:bg-green-100 cursor-pointer" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">🎥 비디오 선택</label>
                    <input type="file" ref={diaryVideoInputRef} onChange={handleDiaryVideoChange} className="w-full text-xs text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer" />
                  </div>
                </div>
                
                <label className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-3 cursor-pointer transition-all ${diaryForm.isPrivate ? 'border-amber-300 bg-amber-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'}`}>
                  <input type="checkbox" checked={diaryForm.isPrivate} onChange={e => setDiaryForm({ ...diaryForm, isPrivate: e.target.checked })} className="mt-0.5 w-5 h-5 accent-amber-600 cursor-pointer shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-gray-800">🔒 나만 보기(비공개)</span>
                    <span className="block text-xs text-gray-500 mt-0.5">체크하면 관리자로 로그인했을 때만 보이고, 일반 방문자 화면과 공유 링크에서 숨겨집니다.</span>
                  </span>
                </label>

                <button type="submit" disabled={isDiarySubmitting} className="w-full bg-green-600 text-white font-black py-6 rounded-[24px] hover:bg-green-700 shadow-2xl shadow-green-100 transition-all text-xl mt-4">
                  {isDiarySubmitting ? "전송 중..." : "🌿 기록 완료"}
                </button>
              </form>
            </div>

            {/* 프리뷰 영역 */}
            <div className="sticky top-12 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-600 animate-pulse"></span>
                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">실제 사이트 미리보기</span>
              </div>

              <div 
                className="bg-white p-8 md:p-10 rounded-3xl shadow-2xl border border-[#f0eee0] relative font-serif"
                style={{ fontFamily: "var(--font-serif-stack)" }}
              >
                <div className="text-sm text-[#8b4513] opacity-60 mb-3">
                  {diaryForm.date
                    ? new Date(diaryForm.date + "T00:00:00+09:00").toLocaleDateString('ko-KR')
                    : new Date().toLocaleDateString('ko-KR')}
                </div>
                <h3 className="text-2xl font-bold text-[#3d3228] mb-6">{diaryForm.title || "제목을 입력해 주세요"}</h3>

                {diaryPreviewImages.length > 0 && (
                  <div className="mb-6 rounded-2xl overflow-hidden border border-[#f0eee0]">
                    <img src={diaryPreviewImages[0]} alt="미리보기" className="w-full h-auto max-h-[500px] object-contain block bg-gray-50" />
                    {diaryPreviewImages.length > 1 && (
                      <div className="bg-black/60 text-white text-xs font-black px-3 py-1 absolute top-12 right-12 rounded-full">
                        +{diaryPreviewImages.length - 1}장 더보기
                      </div>
                    )}
                  </div>
                )}

                {diaryPreviewVideo && (
                  <div className="mb-6 rounded-2xl overflow-hidden border border-[#f0eee0]">
                    <video src={diaryPreviewVideo} controls className="w-full h-auto max-h-[500px] bg-black block" />
                  </div>
                )}

                <p className="text-lg leading-[1.9] text-[#5d5248] whitespace-pre-wrap">
                  {diaryForm.content || "내용을 입력하면 여기에 실시간으로 표시됩니다."}
                </p>
              </div>
              <p className="text-center text-xs text-gray-400 font-medium italic">※ 실제 사이트에서는 위 디자인대로 방문자에게 보여집니다.</p>
            </div>
          </div>

            {/* 일기 목록 + 삭제 */}
            <div className="mt-10 pt-8 border-t border-gray-100">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black text-gray-800">📔 등록된 일기 ({diaryList.length}건)</h3>
                <button onClick={() => loadList('diaries')} className="px-4 py-2 bg-green-50 text-green-600 rounded-xl text-xs font-black hover:bg-green-100 transition-all">🔄 새로고침</button>
              </div>
              {listLoading ? <p className="text-green-500 text-sm text-center py-6 animate-pulse">불러오는 중...</p> : diaryList.length === 0 ? <p className="text-gray-300 text-sm text-center py-6">토큰 없이 바로 관리 · 아직 등록된 항목이 없습니다</p> : (
                <div className="space-y-3">
                  {diaryList.map((d: any) => (
                    <div key={d.id} className="bg-gray-50 rounded-2xl border border-gray-100 overflow-hidden">
                      {/* 윗줄: 이미지 + 텍스트 */}
                      <div className="flex items-center gap-3 p-3">
                        {d.image
                          ? <img src={d.image} alt="" className="w-12 h-12 rounded-xl object-cover flex-shrink-0 border border-gray-200" />
                          : <div className="w-12 h-12 rounded-xl bg-gray-200 flex items-center justify-center text-gray-400 text-xl flex-shrink-0">📷</div>
                        }
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <p className="font-black text-sm text-gray-800 truncate">{d.title}</p>
                            {d.isPrivate === true && (
                              <span className="shrink-0 text-xs font-black text-amber-800 bg-amber-100 border border-amber-300/70 px-2 py-0.5 rounded-full">🔒 나만 보기</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">{d.date}</p>
                          {d.content && <p className="text-xs text-gray-500 mt-0.5 truncate">{d.content.slice(0,40)}{d.content.length > 40 ? '...' : ''}</p>}
                          {d.editHistory && <p className="text-xs text-blue-400 mt-0.5 truncate">✏️ {d.editHistory[d.editHistory.length-1]?.date}</p>}
                        </div>
                      </div>
                      {/* 아랫줄: 버튼 */}
                      <div className="flex border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => handleTogglePrivate('diaries', d)}
                          className={`flex-1 py-2.5 text-xs font-black transition-all border-r border-gray-100 ${d.isPrivate === true ? 'text-amber-800 bg-amber-50 hover:bg-amber-100' : 'text-gray-600 hover:bg-amber-50 hover:text-amber-800'}`}
                          title={d.isPrivate === true ? '전체 공개로 전환' : '나만 보기로 전환'}
                        >
                          {d.isPrivate === true ? '🔓 공개' : '🔒 나만 보기'}
                        </button>
                        <button onClick={() => openEdit('diaries', d)} className="flex-1 py-2.5 text-xs font-black text-blue-500 hover:bg-blue-50 transition-all border-r border-gray-100">✏️ 수정</button>
                        <button onClick={() => handleDelete('diaries', d.id)} disabled={isDeleting === `diaries-${d.id}`} className="flex-1 py-2.5 text-xs font-black text-red-400 hover:bg-red-50 transition-all">
                          {isDeleting === `diaries-${d.id}` ? '삭제중...' : '🗑 삭제'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === "photo" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            <div className="bg-white p-6 md:p-10 rounded-3xl shadow-xl border border-gray-100 space-y-6">
              <div>
                <h2 className="text-2xl font-black text-gray-800 tracking-tighter">📸 나의 일상 올리기</h2>
                <p className="text-gray-400 text-xs font-bold mt-1">사진·동영상을 간단히 올리거나, 함께 글도 쓸 수 있어요</p>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">올리기 옵션 선택</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPhotoWithText(false)}
                      className={`py-3.5 px-4 rounded-2xl border-2 text-sm font-black transition-all cursor-pointer ${
                        !photoWithText
                          ? "border-green-500 bg-green-50 text-green-700"
                          : "border-gray-100 bg-white text-gray-500 hover:border-gray-200"
                      }`}
                    >
                      📷 사진·영상만 올리기
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoWithText(true)}
                      className={`py-3.5 px-4 rounded-2xl border-2 text-sm font-black transition-all cursor-pointer ${
                        photoWithText
                          ? "border-green-500 bg-green-50 text-green-700"
                          : "border-gray-100 bg-white text-gray-500 hover:border-gray-200"
                      }`}
                    >
                      ✍️ 사진·영상 + 글 함께 올리기
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">제목 (선택)</label>
                  <input
                    type="text"
                    value={photoForm.title}
                    onChange={e => setPhotoForm({...photoForm, title: e.target.value})}
                    placeholder="아름다운 거제도의 아침"
                    className="w-full border-2 border-gray-100 rounded-2xl px-5 py-4 outline-none focus:border-green-500 transition-all"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">사진이 찍힌 위치 (선택)</label>
                  <input
                    type="text"
                    value={photoForm.location}
                    onChange={e => setPhotoForm({...photoForm, location: e.target.value})}
                    placeholder="예: 거제도 동부면"
                    className="w-full border-2 border-gray-100 rounded-2xl px-5 py-4 outline-none focus:border-green-500 transition-all"
                  />
                </div>
                {photoWithText && (
                  <div>
                    <label className="text-xs font-black text-green-600 uppercase tracking-widest mb-2 block">✍️ 사진과 함께 남길 글</label>
                    <textarea
                      value={photoForm.content}
                      onChange={e => setPhotoForm({...photoForm, content: e.target.value})}
                      rows={5}
                      placeholder="오늘 있었던 일이나 사진에 담긴 이야기를 자유롭게 적어보세요."
                      className="w-full border-2 border-green-200 bg-green-50/30 rounded-2xl px-5 py-4 outline-none focus:border-green-500 transition-all leading-relaxed"
                    />
                  </div>
                )}
                <label className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-3 cursor-pointer transition-all ${photoForm.isPrivate ? 'border-amber-300 bg-amber-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'}`}>
                  <input type="checkbox" checked={photoForm.isPrivate} onChange={e => setPhotoForm({...photoForm, isPrivate: e.target.checked})} className="mt-0.5 w-5 h-5 accent-amber-600 cursor-pointer shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-gray-800">🔒 나만 보기(비공개)</span>
                    <span className="block text-xs text-gray-500 mt-0.5">체크하면 관리자로 로그인했을 때만 보이고, 일반 방문자 화면과 공유 링크에서 숨겨집니다.</span>
                  </span>
                </label>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest block">
                      사진 선택 (여러 장 가능 · 이어서 추가 가능)
                    </label>
                    {photoImageFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          photoPreviews.forEach(url => URL.revokeObjectURL(url));
                          setPhotoImageFiles([]);
                          setPhotoPreviews([]);
                          if (photoImageInputRef.current) photoImageInputRef.current.value = "";
                        }}
                        className="text-xs font-bold text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        전체 비우기 ({photoImageFiles.length}장)
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    ref={photoImageInputRef}
                    className="w-full text-xs text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-green-50 file:text-green-700 hover:file:bg-green-100 cursor-pointer"
                    onChange={async (e) => {
                      const picked = e.target.files ? Array.from(e.target.files) : [];
                      if (picked.length === 0) return;

                      // 기존에 선택한 사진에 새 사진들을 이어서 누적 추가 (같은 파일 중복 방지)
                      const existingKeys = new Set(photoImageFiles.map(f => `${f.name}_${f.size}_${f.lastModified}`));
                      const uniqueNew = picked.filter(f => !existingKeys.has(`${f.name}_${f.size}_${f.lastModified}`));
                      const toAdd = uniqueNew.length > 0 ? uniqueNew : picked;
                      const newUrls = toAdd.map(file => URL.createObjectURL(file));

                      const isFirstBatch = photoImageFiles.length === 0;
                      setPhotoImageFiles(prev => [...prev, ...toAdd]);
                      setPhotoPreviews(prev => [...prev, ...newUrls]);

                      // 같은 폴더/다른 폴더에서 다시 이어서 고를 수 있게 input value 초기화
                      e.target.value = "";

                      // 첫 사진에서 위치 정보 자동 추출 (위치가 비어 있을 때만)
                      if (isFirstBatch && !photoForm.location.trim()) {
                        try {
                          const gps = await exifr.gps(toAdd[0]);
                          if (gps && gps.latitude && gps.longitude) {
                            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${gps.latitude}&lon=${gps.longitude}&zoom=14&addressdetails=1`);
                            const data = await res.json();
                            if (data && data.address) {
                              const province = data.address.province || data.address.state || '';
                              const city = data.address.city || data.address.town || data.address.county || '';
                              const suburb = data.address.suburb || data.address.village || data.address.neighbourhood || '';
                              const locationStr = `${province} ${city} ${suburb}`.trim().replace(/\s+/g, ' ');
                              if (locationStr) {
                                setPhotoForm(prev => ({ ...prev, location: locationStr }));
                              }
                            }
                          }
                        } catch (err) {
                          console.error('EXIF 추출 실패:', err);
                        }
                      }
                    }}
                  />
                  <p className="text-xs text-gray-400 mt-1.5">
                    💡 한 번에 여러 장을 고르거나, 버튼을 다시 눌러 사진을 계속 추가할 수 있어요.
                  </p>

                  {/* 선택된 여러 장 사진 관리 썸네일 (순서 이동 · 개별 삭제) */}
                  {photoPreviews.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-black text-green-700">
                          📷 선택된 사진 {photoPreviews.length}장 (1번이 대표 사진)
                        </span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                        {photoPreviews.map((url, idx) => (
                          <div key={`${url}-${idx}`} className="relative rounded-2xl overflow-hidden border-2 border-gray-100 bg-gray-50 aspect-square shadow-xs">
                            <img src={url} alt={`선택 ${idx + 1}`} className="w-full h-full object-cover" />
                            <span className="absolute top-1.5 left-1.5 bg-black/65 text-white text-xs font-black px-1.5 py-0.5 rounded-full">
                              {idx === 0 ? "대표" : idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removePhotoFileAt(idx)}
                              aria-label={`${idx + 1}번 사진 제거`}
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/90 hover:bg-red-600 text-white text-xs font-black flex items-center justify-center shadow cursor-pointer"
                            >
                              ✕
                            </button>
                            {photoPreviews.length > 1 && (
                              <div className="absolute bottom-1 inset-x-1 flex justify-between gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePhotoFile(idx, -1)}
                                  aria-label="왼쪽으로 이동"
                                  className="px-1.5 py-0.5 rounded bg-black/60 text-white text-xs font-bold disabled:opacity-25 cursor-pointer"
                                >
                                  ◀
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === photoPreviews.length - 1}
                                  onClick={() => movePhotoFile(idx, 1)}
                                  aria-label="오른쪽으로 이동"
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

                {/* 동영상 선택 (1개 · 최대 24MB) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest block">
                      동영상 선택 (선택 · 1개 · 최대 24MB)
                    </label>
                    {photoVideoFile && (
                      <button
                        type="button"
                        onClick={clearPhotoVideo}
                        className="text-xs font-bold text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        동영상 빼기
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="video/*"
                    ref={photoVideoInputRef}
                    className="w-full text-xs text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-green-50 file:text-green-700 hover:file:bg-green-100 cursor-pointer"
                    onChange={handlePhotoVideoChange}
                  />
                  <p className="text-xs text-gray-400 mt-1.5">
                    💡 mp4·mov 영상을 1개 올릴 수 있어요. 24MB가 넘는 영상은 고르는 즉시 안내합니다. 사진 없이 동영상만 올려도 됩니다.
                  </p>
                  {photoVideoError && (
                    <p className="mt-2 text-xs font-bold text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
                      {photoVideoError}
                    </p>
                  )}
                  {photoVideoFile && photoVideoPreview && (
                    <div className="mt-3 rounded-2xl overflow-hidden border-2 border-gray-100 bg-black">
                      <video src={photoVideoPreview} controls playsInline preload="metadata" className="w-full max-h-64 object-contain block bg-black" />
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border-t border-gray-100">
                        <span className="text-xs font-bold text-gray-600 truncate">
                          🎬 {photoVideoFile.name} · {formatVideoSize(photoVideoFile.size)}
                        </span>
                        <button
                          type="button"
                          onClick={clearPhotoVideo}
                          aria-label="선택한 동영상 빼기"
                          className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-red-50 text-red-600 text-xs font-black hover:bg-red-100 cursor-pointer shrink-0"
                        >
                          빼기 ✕
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="sticky top-12 space-y-6">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">미리보기</span>
              </div>
              
              <div className="bg-white p-6 rounded-3xl shadow-2xl border border-gray-100">
                <div className="mb-4 flex justify-between items-center text-xs text-gray-400 font-bold uppercase tracking-widest">
                  <span>{new Date().toLocaleDateString('ko-KR')}</span>
                  <span>{photoForm.location || "위치 지정 안됨"}</span>
                </div>
                
                <div className="relative w-full rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 aspect-square sm:aspect-auto sm:min-h-[400px] group/slider">
                  {photoPreviews.length > 1 && (
                    <>
                      <button 
                        onClick={(e) => {
                          const container = e.currentTarget.parentElement?.querySelector('.scroll-container');
                          if (container) container.scrollBy({ left: -300, behavior: 'smooth' });
                        }}
                        className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/30 text-white w-8 h-8 rounded-full z-20 flex items-center justify-center opacity-0 group-hover/slider:opacity-100 transition-opacity hover:bg-black/60 shadow-lg pointer-events-auto"
                      >
                        ❮
                      </button>
                      <button 
                        onClick={(e) => {
                          const container = e.currentTarget.parentElement?.querySelector('.scroll-container');
                          if (container) container.scrollBy({ left: 300, behavior: 'smooth' });
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/30 text-white w-8 h-8 rounded-full z-20 flex items-center justify-center opacity-0 group-hover/slider:opacity-100 transition-opacity hover:bg-black/60 shadow-lg pointer-events-auto"
                      >
                        ❯
                      </button>
                    </>
                  )}
                  {photoPreviews.length > 0 ? (
                    <div className="scroll-container flex overflow-x-auto snap-x snap-mandatory h-full w-full scrollbar-hide">
                      {photoPreviews.map((url, idx) => (
                        <div key={idx} className="w-full h-full flex-shrink-0 snap-center relative">
                          <img src={url} alt={`미리보기 ${idx+1}`} className="w-full h-full object-cover" />
                          {photoPreviews.length > 1 && (
                            <div className="absolute top-4 right-4 bg-black/60 text-white text-xs font-black px-3 py-1.5 rounded-full backdrop-blur-sm z-10 shadow-lg border border-white/20">
                              {idx + 1} / {photoPreviews.length}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : photoVideoPreview ? (
                    <div className="absolute inset-0 bg-black flex items-center justify-center">
                      <video src={photoVideoPreview} controls playsInline preload="metadata" className="w-full h-full object-contain block" />
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-300">
                      <span className="text-4xl mb-2">📸</span>
                      <p className="text-xs font-bold">사진·동영상을 선택하면 표시됩니다</p>
                    </div>
                  )}
                  {/* 하단 정보 오버레이 (미리보기 용) */}
                  {photoPreviews.length > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4 text-white z-10 pointer-events-none">
                      {photoForm.title && <h3 className="font-bold text-lg mb-1">{photoForm.title}</h3>}
                      <p className="text-xs opacity-80 flex items-center gap-1">
                        {photoForm.location ? `📍 ${photoForm.location} · ` : ""}{new Date().toLocaleDateString('ko-KR')}
                      </p>
                    </div>
                  )}
                </div>

                {photoWithText && photoForm.content.trim() && (
                  <div className="mt-4 pt-4 border-t border-gray-100 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {photoForm.content}
                  </div>
                )}
              </div>

              <button
                onClick={handlePhotoSubmit}
                disabled={isPhotoUploading || (photoImageFiles.length === 0 && !photoVideoFile)}
                className="w-full bg-green-500 text-white font-black py-5 rounded-[24px] hover:bg-green-600 shadow-xl shadow-green-100 transition-all text-lg disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {isPhotoUploading
                  ? `⏳ ${photoUploadProgress || '업로드 중...'}`
                  : photoImageFiles.length > 0 && photoVideoFile
                    ? `🚀 사진 ${photoImageFiles.length}장 + 동영상 등록하기`
                    : photoVideoFile
                      ? '🚀 동영상 등록하기'
                      : photoImageFiles.length > 1
                        ? `🚀 사진 ${photoImageFiles.length}장 한꺼번에 등록하기`
                        : '🚀 사진 등록하기'}
              </button>
            </div>

            {/* 사진 목록 + 삭제 */}
            <div className="mt-10 pt-8 border-t border-gray-100 col-span-1 lg:col-span-2">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black text-gray-800">📸 등록된 일상 ({photoList.length}건)</h3>
                <button onClick={() => loadList('photos')} className="px-4 py-2 bg-green-50 text-green-600 rounded-xl text-xs font-black hover:bg-green-100 transition-all">🔄 새로고침</button>
              </div>
              {listLoading ? <p className="text-green-500 text-sm text-center py-6 animate-pulse">불러오는 중...</p> : photoList.length === 0 ? <p className="text-gray-300 text-sm text-center py-6">토큰 없이 바로 관리 · 아직 등록된 항목이 없습니다</p> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {photoList.map((p: any) => {
                    const count = Array.isArray(p.imageUrls) && p.imageUrls.length > 0 ? p.imageUrls.length : (p.imageUrl ? 1 : 0);
                    const hasVideo = typeof p.video === 'string' && p.video.length > 0;
                    return (
                    <div key={p.id} className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm flex flex-col">
                      <div className="aspect-square relative overflow-hidden bg-gray-50 border-b border-gray-100">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" className="w-full h-full object-cover" />
                        ) : hasVideo ? (
                          <div className="flex items-center justify-center h-full bg-stone-800 text-white text-3xl">🎬</div>
                        ) : (
                          <div className="flex items-center justify-center h-full text-gray-300 text-3xl">📸</div>
                        )}
                        <div className="absolute top-2 left-2 bg-black/55 text-white text-xs font-bold px-2 py-1 rounded-full backdrop-blur-sm">
                          {p.date}
                        </div>
                        <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
                          {p.isPrivate === true && (
                            <div className="bg-amber-500/95 text-white text-xs font-black px-2 py-1 rounded-full shadow">
                              🔒 나만 보기
                            </div>
                          )}
                          {count > 1 && (
                            <div className="bg-green-600/90 text-white text-xs font-black px-2 py-1 rounded-full shadow">
                              📷 {count}장
                            </div>
                          )}
                          {hasVideo && (
                            <div className="bg-black/60 text-white text-xs font-black px-2 py-1 rounded-full shadow">
                              🎬 영상
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="font-black text-sm text-gray-800 mb-1 line-clamp-1">{p.title || "제목 없음"}</p>
                          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest flex items-center gap-1">📍 {p.location || "위치 없음"}</p>
                          {p.content && (
                            <p className="text-xs text-gray-600 mt-2 line-clamp-2 whitespace-pre-wrap">{p.content}</p>
                          )}
                        </div>
                        <div className="flex gap-1.5 mt-4 pt-4 border-t border-gray-50">
                          <button
                            type="button"
                            onClick={() => handleTogglePrivate('photos', p)}
                            className={`flex-1 py-2 text-xs font-black rounded-xl transition-colors ${p.isPrivate === true ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-gray-50 text-gray-600 hover:bg-amber-50 hover:text-amber-800'}`}
                            title={p.isPrivate === true ? '전체 공개로 전환' : '나만 보기로 전환'}
                          >
                            {p.isPrivate === true ? '🔓 공개' : '🔒 나만 보기'}
                          </button>
                          <button onClick={() => openEdit('photos', p)} className="flex-1 py-2 text-xs font-black bg-gray-50 text-gray-600 rounded-xl hover:bg-blue-50 hover:text-blue-600 transition-colors">수정</button>
                          <button onClick={() => handleDelete('photos', p.id)} disabled={isDeleting === `photos-${p.id}`} className="flex-1 py-2 text-xs font-black bg-gray-50 text-red-400 rounded-xl hover:bg-red-50 hover:text-red-600 transition-colors">
                            {isDeleting === `photos-${p.id}` ? '삭제중' : '삭제'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );})}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "signboard" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-start">
            {/* 입력 폼 영역 (모바일 기본 최적화) */}
            <div className="bg-white p-4 sm:p-6 md:p-10 rounded-[24px] sm:rounded-3xl shadow-xl border border-gray-100 space-y-5 sm:space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-800 tracking-tighter">🖌️ 현판과 글씨 등록</h2>
                  <p className="text-gray-400 text-xs font-bold mt-1">
                    사진과 제목, 설명 3가지만 꼭 적고 나머지는 알 때만 적어주세요
                  </p>
                  <p className="inline-flex items-center gap-1 mt-2 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-black">
                    🔓 토큰 설정 불필요 · 등록 즉시 사이트에 바로 반영됩니다
                  </p>
                </div>
                <a
                  href="/signboards"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-black text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-2 rounded-xl border border-amber-200 whitespace-nowrap transition-all"
                >
                  페이지 보기 ↗
                </a>
              </div>

              <div className="space-y-4 sm:space-y-5">
                {/* 1. 사진 선택 (필수) */}
                <div>
                  <label className="text-xs font-black text-gray-600 mb-2 block">
                    1. 현판 사진 선택 <span className="text-red-500">(필수 · 여러 장 가능)</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    ref={signboardImageInputRef}
                    className="w-full text-sm text-gray-500 file:mr-3 file:py-3 file:px-5 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-amber-50 file:text-amber-800 hover:file:bg-amber-100 cursor-pointer"
                    onChange={async (e) => {
                      const files = e.target.files;
                      if (!files || files.length === 0) return;
                      signboardPreviews.forEach(url => URL.revokeObjectURL(url));
                      setSignboardImageFiles(files);
                      const urls = Array.from(files).map(file => URL.createObjectURL(file));
                      setSignboardPreviews(urls);

                      // 사진에 위치 정보(GPS)가 있고 장소 칸이 비어있으면 자동으로 채워줌
                      if (!signboardForm.location.trim()) {
                        try {
                          const gps = await exifr.gps(files[0]);
                          if (gps && gps.latitude && gps.longitude) {
                            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${gps.latitude}&lon=${gps.longitude}&zoom=14&addressdetails=1`);
                            const data = await res.json();
                            if (data && data.address) {
                              const province = data.address.province || data.address.state || '';
                              const city = data.address.city || data.address.town || data.address.county || '';
                              const suburb = data.address.suburb || data.address.village || data.address.neighbourhood || '';
                              const locationStr = `${province} ${city} ${suburb}`.trim().replace(/\s+/g, ' ');
                              if (locationStr) {
                                setSignboardForm(prev => prev.location.trim() ? prev : ({ ...prev, location: locationStr }));
                              }
                            }
                          }
                        } catch (err) {
                          console.error('EXIF 추출 실패:', err);
                        }
                      }
                    }}
                  />
                  {/* 모바일에서 선택한 사진 바로 확인 */}
                  {signboardPreviews.length > 0 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide lg:hidden">
                      {signboardPreviews.map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt={`선택된 사진 ${idx + 1}`}
                          className="h-20 w-auto max-w-[140px] object-contain rounded-xl bg-[#1d1a16] p-1 border border-gray-200 flex-shrink-0"
                        />
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-gray-400 mt-1.5">
                    ※ 첫 번째 사진이 대표 사진이 됩니다. (가로로 긴 현판도 글씨가 잘리지 않게 보여집니다)
                  </p>
                </div>

                {/* 2. 현판 글씨 / 제목 (필수) */}
                <div>
                  <label className="text-xs font-black text-gray-600 mb-1.5 block">
                    2. 현판 글씨 / 제목 <span className="text-red-500">(필수)</span>
                  </label>
                  <input
                    type="text"
                    value={signboardForm.title}
                    onChange={e => setSignboardForm({ ...signboardForm, title: e.target.value })}
                    placeholder="예: 洗心亭 (세심정) 또는 세심정"
                    className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-base outline-none focus:border-amber-600 transition-all font-bold"
                  />
                </div>

                {/* 3. 한 줄 뜻풀이 (선택) */}
                <div>
                  <label className="text-xs font-black text-gray-600 mb-1.5 block">
                    3. 한 줄 뜻풀이 <span className="text-gray-400 font-semibold">(선택)</span>
                  </label>
                  <input
                    type="text"
                    value={signboardForm.meaning}
                    onChange={e => setSignboardForm({ ...signboardForm, meaning: e.target.value })}
                    placeholder="예: 마음을 깨끗이 씻는 정자"
                    className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-base outline-none focus:border-amber-600 transition-all"
                  />
                </div>

                {/* 4. 상세 설명 및 감상 (필수) */}
                <div>
                  <label className="text-xs font-black text-gray-600 mb-1.5 block">
                    4. 상세 설명 및 감상 <span className="text-red-500">(필수)</span>
                  </label>
                  <textarea
                    value={signboardForm.content}
                    onChange={e => setSignboardForm({ ...signboardForm, content: e.target.value })}
                    rows={5}
                    placeholder="글씨의 유래, 담긴 뜻, 직접 보고 느낀 감상 등을 편하게 적어주세요. (줄바꿈이 그대로 반영됩니다)"
                    className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-base outline-none focus:border-amber-600 transition-all leading-relaxed"
                  />
                </div>

                {/* 5 & 6. 장소 / 출처 + 글쓴이 / 서체 (선택) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="text-xs font-black text-gray-600 mb-1.5 block">
                      5. 장소 / 출처 <span className="text-gray-400 font-semibold">(선택)</span>
                    </label>
                    <input
                      type="text"
                      value={signboardForm.location}
                      onChange={e => setSignboardForm({ ...signboardForm, location: e.target.value })}
                      placeholder="예: 거제 ○○서원, 영주 부석사"
                      className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-base sm:text-sm outline-none focus:border-amber-600 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-gray-600 mb-1.5 block">
                      6. 글쓴이 / 서체 <span className="text-gray-400 font-semibold">(선택)</span>
                    </label>
                    <input
                      type="text"
                      value={signboardForm.author}
                      onChange={e => setSignboardForm({ ...signboardForm, author: e.target.value })}
                      placeholder="예: 추사 김정희 · 해서체"
                      className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-base sm:text-sm outline-none focus:border-amber-600 transition-all"
                    />
                  </div>
                </div>

                {/* 7. 분류 선택 */}
                <div>
                  <label className="text-xs font-black text-gray-600 mb-2 block">
                    7. 분류 선택 <span className="text-gray-400 font-semibold">(선택)</span>
                  </label>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    {SIGNBOARD_CATEGORIES.map(cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSignboardForm({ ...signboardForm, category: cat })}
                        className={`px-4 py-3 sm:py-2.5 rounded-xl text-xs font-black transition-all border ${
                          signboardForm.category === cat
                            ? 'bg-amber-700 text-white border-amber-700 shadow-md'
                            : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 모바일 전용 바로 등록 버튼 (스크롤 없이 즉시 등록) */}
                <button
                  type="button"
                  onClick={handleSignboardSubmit}
                  disabled={isSignboardUploading || !signboardImageFiles || !signboardForm.title.trim() || !signboardForm.content.trim()}
                  className="lg:hidden w-full bg-amber-700 text-white font-black py-4 rounded-2xl hover:bg-amber-800 shadow-lg shadow-amber-100 transition-all text-base disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                >
                  {isSignboardUploading ? '업로드 중... ⏳' : '✅ 현판 이야기 바로 등록하기'}
                </button>
              </div>
            </div>

            {/* 오른쪽: 실시간 미리보기 + 등록 버튼 */}
            <div className="lg:sticky lg:top-8 space-y-5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 animate-pulse"></span>
                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">실제 사이트 미리보기</span>
              </div>

              <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
                {/* 현판 사진 미리보기 (글씨 안 잘리게 object-contain) */}
                <div className="bg-[#1d1a16] min-h-[220px] max-h-[340px] flex items-center justify-center p-4 relative">
                  {signboardPreviews.length > 0 ? (
                    <>
                      <img
                        src={signboardPreviews[0]}
                        alt="현판 미리보기"
                        className="max-h-[300px] w-auto max-w-full object-contain rounded-xl shadow-lg"
                      />
                      {signboardPreviews.length > 1 && (
                        <div className="absolute top-3 right-3 bg-black/60 text-white text-xs font-black px-3 py-1 rounded-full">
                          총 {signboardPreviews.length}장 선택됨
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center text-white/35 py-10">
                      <span className="text-4xl block mb-2">🖌️</span>
                      <p className="text-xs font-bold">사진을 선택하면 잘림 없이 여기에 표시됩니다</p>
                    </div>
                  )}
                </div>

                {/* 텍스트 미리보기 */}
                <div className="p-6 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-black">
                      🖌️ {signboardForm.category}
                    </span>
                    <span className="text-xs text-gray-400 font-bold">
                      {new Date().toLocaleDateString('ko-KR')}
                    </span>
                  </div>

                  <div>
                    <h3
                      className="text-2xl font-serif font-black text-gray-800"
                      style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
                    >
                      {signboardForm.title || "현판 글씨 / 제목이 표시됩니다"}
                    </h3>
                    {signboardForm.meaning && (
                      <p
                        className="mt-2 pl-3 border-l-4 border-amber-500/60 text-sm text-amber-900 font-bold"
                        style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
                      >
                        “{signboardForm.meaning}”
                      </p>
                    )}
                  </div>

                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap pt-2 border-t border-gray-100">
                    {signboardForm.content || "여기에 작성하신 상세 설명과 감상이 표시됩니다."}
                  </p>

                  {(signboardForm.location || signboardForm.author) && (
                    <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100 text-xs text-gray-500 font-bold">
                      {signboardForm.location && (
                        <span className="bg-gray-50 px-3 py-1 rounded-full">📍 {signboardForm.location}</span>
                      )}
                      {signboardForm.author && (
                        <span className="bg-gray-50 px-3 py-1 rounded-full">✍️ {signboardForm.author}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignboardSubmit}
                disabled={isSignboardUploading || !signboardImageFiles || !signboardForm.title.trim() || !signboardForm.content.trim()}
                className="w-full bg-amber-700 text-white font-black py-5 rounded-[24px] hover:bg-amber-800 shadow-xl shadow-amber-100 transition-all text-lg disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
              >
                {isSignboardUploading ? '업로드 중... ⏳' : '✅ 현판 이야기 등록하기'}
              </button>
            </div>

            {/* 등록된 현판 목록 + 수정/삭제 */}
            <div className="mt-6 pt-8 border-t border-gray-200/70 col-span-1 lg:col-span-2">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black text-gray-800">🖌️ 등록된 현판·글씨 ({signboardList.length}건)</h3>
                <button
                  type="button"
                  onClick={() => loadList('signboards')}
                  className="px-4 py-2 bg-amber-50 text-amber-800 rounded-xl text-xs font-black hover:bg-amber-100 transition-all"
                >
                  🔄 새로고침
                </button>
              </div>

              {listLoading ? (
                <p className="text-amber-700 text-sm text-center py-6 animate-pulse">불러오는 중...</p>
              ) : signboardList.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8 bg-white rounded-3xl border border-gray-100">
                  등록된 현판이 아직 없습니다. 위 폼에서 첫 현판을 올려보세요!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {signboardList.map((s: any) => (
                    <div key={s.id} className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm flex flex-col">
                      <div className="aspect-[16/10] bg-[#1d1a16] relative flex items-center justify-center p-2">
                        {s.imageUrl ? (
                          <img src={s.imageUrl} alt={s.title} className="max-h-full max-w-full object-contain" />
                        ) : (
                          <div className="text-white/30 text-3xl">🖌️</div>
                        )}
                        <div className="absolute top-2 left-2 bg-black/60 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                          {s.category || '현판'}
                        </div>
                        <div className="absolute top-2 right-2 bg-black/60 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                          {s.date}
                        </div>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <p className="font-black text-base text-gray-800 line-clamp-1">{s.title}</p>
                          {s.meaning && <p className="text-xs text-amber-800 font-bold mt-1 line-clamp-1">“{s.meaning}”</p>}
                          <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">{s.content}</p>
                          {(s.location || s.author) && (
                            <p className="text-xs text-gray-400 mt-2 truncate">
                              {s.location ? `📍 ${s.location}` : ''} {s.author ? `✍️ ${s.author}` : ''}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2 pt-3 border-t border-gray-100">
                          <button
                            type="button"
                            onClick={() => openEdit('signboards', s)}
                            className="flex-1 py-2.5 text-xs font-black bg-gray-50 text-gray-700 rounded-xl hover:bg-blue-50 hover:text-blue-600 transition-colors"
                          >
                            ✏️ 수정
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete('signboards', s.id)}
                            disabled={isDeleting === `signboards-${s.id}`}
                            className="flex-1 py-2.5 text-xs font-black bg-gray-50 text-red-400 rounded-xl hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            {isDeleting === `signboards-${s.id}` ? '삭제중...' : '🗑 삭제'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "file" && (
          <div className="space-y-6 max-w-2xl mx-auto">
            <div className="bg-white p-5 sm:p-8 rounded-[24px] sm:rounded-3xl shadow-xl border border-gray-100">
              <div className="mb-6">
                <h2 className="text-xl sm:text-2xl font-black text-gray-800">📂 파일 바로 올리기</h2>
                <p className="inline-flex items-center gap-1 mt-2 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-black">
                  🔓 토큰 설정 불필요 · 최대 24MB 즉시 업로드
                </p>
              </div>
              <form onSubmit={handleFileUpload} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-gray-500">저장할 파일 이름 (선택 · 비우면 원래 이름 사용)</label>
                  <input
                    type="text"
                    value={uploadPath}
                    onChange={e => setUploadPath(e.target.value)}
                    placeholder="예: 안내문.pdf 또는 사진.jpg"
                    className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3 text-base bg-gray-50 outline-none focus:border-blue-500 focus:bg-white transition-all"
                  />
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={e => setUploadFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-sm text-gray-500 file:mr-3 file:py-3 file:px-5 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                />
                <button
                  type="submit"
                  disabled={isUploading}
                  className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl hover:bg-blue-700 transition-all text-base disabled:opacity-50"
                >
                  {isUploading ? "업로드 중... ⏳" : "📂 바로 업로드하기"}
                </button>
                {uploadMessage && (
                  <p className="text-xs text-center font-bold text-blue-600 break-all bg-blue-50 p-3 rounded-xl">
                    {uploadMessage}
                  </p>
                )}
              </form>
            </div>

            {/* 업로드된 파일 목록 */}
            <div className="bg-white p-5 sm:p-8 rounded-[24px] sm:rounded-3xl shadow-xl border border-gray-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base sm:text-lg font-black text-gray-800">📎 올린 파일 ({fileList.length}개)</h3>
                <button
                  type="button"
                  onClick={() => loadList('files')}
                  className="px-3.5 py-2 bg-blue-50 text-blue-600 rounded-xl text-xs font-black hover:bg-blue-100 transition-all"
                >
                  🔄 새로고침
                </button>
              </div>
              {listLoading ? (
                <p className="text-blue-500 text-sm text-center py-6 animate-pulse">불러오는 중...</p>
              ) : fileList.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-6">아직 올린 파일이 없습니다.</p>
              ) : (
                <div className="space-y-2.5">
                  {fileList.map((f: any) => (
                    <div key={f.key} className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-gray-800 break-all">{f.name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {(f.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={f.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 sm:flex-none text-center px-3 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-xs font-black hover:bg-gray-100"
                        >
                          열기 ↗
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            const full = `${window.location.origin}${f.url}`;
                            try {
                              await navigator.clipboard.writeText(full);
                              alert('✅ 파일 링크가 복사되었습니다! 카톡에 붙여넣어 공유하세요.');
                            } catch {
                              window.prompt('링크를 복사하세요:', full);
                            }
                          }}
                          className="flex-1 sm:flex-none px-3 py-2 bg-[#FEE500] text-[#191919] rounded-xl text-xs font-black"
                        >
                          💬 링크복사
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFile(f.key, f.name)}
                          disabled={isDeleting === `file-${f.key}`}
                          className="px-3 py-2 bg-red-50 text-red-500 rounded-xl text-xs font-black hover:bg-red-100"
                        >
                          {isDeleting === `file-${f.key}` ? '...' : '삭제'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* 수정 모달 */}
      {editItem && editType && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => {setEditItem(null);setEditType(null);}}>
          <div className="bg-white rounded-3xl p-8 w-full max-w-lg space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e=>e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-black text-gray-800">✏️ {editType === 'poems' ? '시' : editType === 'diaries' ? '일기' : editType === 'signboards' ? '현판·글씨' : '일상'} 수정</h3>
              <button onClick={() => {setEditItem(null);setEditType(null);}} className="text-gray-300 hover:text-gray-600 text-2xl">✕</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">{editType === 'signboards' ? '현판 글씨 / 제목' : '제목'}</label>
                <input type="text" value={editForm.title} onChange={e=>setEditForm({...editForm,title:e.target.value})} className="w-full border-2 border-gray-100 rounded-xl px-4 py-3 outline-none focus:border-blue-500" placeholder="제목을 입력하세요 (선택사항)" />
              </div>
              {editType === 'diaries' && (
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">📅 일기 날짜</label>
                  <input type="date" value={editForm.date} onChange={e=>setEditForm({...editForm,date:e.target.value})} className="w-full border-2 border-gray-100 rounded-xl px-4 py-3 outline-none focus:border-blue-500" />
                  <p className="text-xs text-gray-400 mt-2">비워 두면 기존 날짜가 그대로 유지됩니다.</p>
                </div>
              )}
              {editType === 'signboards' && (
                <>
                  <div>
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">한 줄 뜻풀이</label>
                    <input type="text" value={editForm.meaning} onChange={e=>setEditForm({...editForm,meaning:e.target.value})} className="w-full border-2 border-gray-100 rounded-xl px-4 py-3 outline-none focus:border-blue-500" placeholder="한 줄 뜻풀이 (선택)" />
                  </div>
                  <div>
                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">분류</label>
                    <div className="flex flex-wrap gap-2">
                      {SIGNBOARD_CATEGORIES.map(cat => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEditForm({ ...editForm, category: cat })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black border ${
                            editForm.category === cat
                              ? 'bg-amber-700 text-white border-amber-700'
                              : 'bg-gray-50 text-gray-500 border-gray-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              {(editType === 'photos' || editType === 'signboards') && (
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">{editType === 'signboards' ? '장소 / 출처' : '위치'}</label>
                  <input type="text" value={editForm.location} onChange={e=>setEditForm({...editForm,location:e.target.value})} className="w-full border-2 border-gray-100 rounded-xl px-4 py-3 outline-none focus:border-blue-500" placeholder="위치를 입력하세요" />
                </div>
              )}
              {/* 내용 필드: 일기, 현판, 일상, 또는 시 중에서 내용이 있는 경우(디자인 모드) 표시 */}
              {!(editType === 'poems' && !editItem.content) && (
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">
                    {editType === 'signboards' ? '상세 설명 및 감상' : editType === 'photos' ? '사진과 함께 남길 글 (선택)' : '내용'}
                  </label>
                  <textarea
                    value={editForm.content}
                    onChange={e=>setEditForm({...editForm,content:e.target.value})}
                    rows={5}
                    placeholder={editType === 'photos' ? '글을 함께 남기고 싶으면 여기에 적어주세요 (비워 두면 사진만 표시됩니다)' : undefined}
                    className="w-full border-2 border-gray-100 rounded-xl px-4 py-3 outline-none focus:border-blue-500 leading-relaxed"
                  />
                </div>
              )}
              {(editType === 'poems' || editType === 'signboards') && (
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">{editType === 'signboards' ? '글쓴이 / 서체' : '작가'}</label>
                  <input type="text" value={editForm.author} onChange={e=>setEditForm({...editForm,author:e.target.value})} className="w-full border-2 border-gray-100 rounded-xl px-4 py-3 outline-none focus:border-blue-500" />
                </div>
              )}
              <div>
                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">📷 사진 관리 (삭제 및 추가)</label>
                
                {/* 기존 사진 리스트 */}
                {editExistingImages.length > 0 && (
                  <div className="flex gap-3 overflow-x-auto pb-4 mb-4">
                    {editExistingImages.map((url: string, idx: number) => (
                      <div key={`exist-${idx}`} className="relative w-24 h-24 flex-shrink-0 rounded-2xl overflow-hidden border-2 border-gray-100 shadow-sm group">
                        <img src={url} alt={`기존-${idx}`} className="w-full h-full object-cover" />
                        <button 
                          type="button"
                          onClick={() => setEditExistingImages(editExistingImages.filter((_: string, i: number) => i !== idx))}
                          className="absolute top-1 right-1 bg-red-500/90 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-black hover:bg-red-600 shadow-md cursor-pointer"
                          title="삭제"
                        >✕</button>
                      </div>
                    ))}
                  </div>
                )}

                {/* 사진 추가 폼 (시의 경우 단일, 일상/일기/현판의 경우 다중 누적 추가) */}
                <input 
                  type="file" 
                  ref={editImageRef} 
                  accept="image/*" 
                  multiple={editType === 'diaries' || editType === 'photos' || editType === 'signboards'}
                  onChange={e => {
                    const picked = e.target.files ? Array.from(e.target.files) : [];
                    if (picked.length === 0) return;
                    if (editType === 'poems') {
                      setEditImage(picked[0]);
                    } else {
                      setEditNewImages(prev => [...prev, ...picked]);
                      setEditNewImagePreviews(prev => [...prev, ...picked.map(f => URL.createObjectURL(f))]);
                      e.target.value = "";
                    }
                  }} 
                  className="w-full text-sm text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100 cursor-pointer" 
                />
                
                {/* 새 사진 미리보기 리스트 (개별 삭제 가능) */}
                {editNewImagePreviews.length > 0 && (
                  <div className="flex gap-3 overflow-x-auto mt-4 pb-2">
                    {editNewImagePreviews.map((url: string, idx: number) => (
                      <div key={`new-${idx}`} className="relative w-24 h-24 flex-shrink-0 rounded-2xl overflow-hidden border-2 border-blue-200 border-dashed shadow-sm">
                        <img src={url} alt={`새사진-${idx}`} className="w-full h-full object-cover opacity-90" />
                        <span className="absolute bottom-1 left-1 bg-blue-600/90 text-white text-xs font-black px-1.5 py-0.5 rounded-full">New</span>
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(url);
                            setEditNewImages(prev => prev.filter((_, i) => i !== idx));
                            setEditNewImagePreviews(prev => prev.filter((_, i) => i !== idx));
                          }}
                          className="absolute top-1 right-1 bg-red-500/90 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-black hover:bg-red-600 shadow cursor-pointer"
                          title="새 사진 제거"
                        >✕</button>
                      </div>
                    ))}
                  </div>
                )}
                
                {/* 단일 추가(poems) 힌트 */}
                {editType === 'poems' && editItem.imageUrl && !editImage && (
                  <p className="text-xs text-gray-400 mt-2">새 사진을 선택하면 교체됩니다.</p>
                )}
              </div>
              {editType === 'photos' && (
                <div>
                  <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">🎬 동영상 관리 (유지 · 교체 · 제거)</label>

                  {editExistingVideo && !editNewVideo && (
                    <div className="rounded-2xl overflow-hidden border-2 border-gray-100 bg-black">
                      <video src={editExistingVideo} controls playsInline preload="metadata" className="w-full max-h-56 object-contain block bg-black" />
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border-t border-gray-100">
                        <span className="text-xs font-bold text-gray-500">현재 등록된 동영상</span>
                        <button
                          type="button"
                          onClick={() => setEditExistingVideo("")}
                          className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-red-50 text-red-600 text-xs font-black hover:bg-red-100 cursor-pointer shrink-0"
                        >
                          영상 제거
                        </button>
                      </div>
                    </div>
                  )}

                  {editNewVideo && editNewVideoPreview && (
                    <div className="mt-3 rounded-2xl overflow-hidden border-2 border-blue-200 border-dashed bg-black relative">
                      <video src={editNewVideoPreview} controls playsInline preload="metadata" className="w-full max-h-56 object-contain block bg-black" />
                      <span className="absolute top-2 left-2 bg-blue-600/90 text-white text-xs font-black px-2 py-0.5 rounded-full">새 영상 · 저장하면 교체</span>
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border-t border-gray-100">
                        <span className="text-xs font-bold text-gray-600 truncate">🎬 {editNewVideo.name} · {formatVideoSize(editNewVideo.size)}</span>
                        <button
                          type="button"
                          onClick={clearEditNewVideo}
                          className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-gray-100 text-gray-600 text-xs font-black hover:bg-gray-200 cursor-pointer shrink-0"
                        >
                          취소
                        </button>
                      </div>
                    </div>
                  )}

                  {!editNewVideo && (
                    <>
                      <input
                        type="file"
                        ref={editVideoRef}
                        accept="video/*"
                        onChange={handleEditVideoChange}
                        className={`w-full text-sm text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-black file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100 cursor-pointer ${editExistingVideo ? 'mt-3' : ''}`}
                      />
                      <p className="text-xs text-gray-400 mt-1.5">
                        {editExistingVideo ? '새 영상을 고르면 기존 영상과 교체됩니다. (최대 24MB)' : '영상이 없습니다. 새 영상을 1개 고를 수 있습니다. (최대 24MB)'}
                      </p>
                    </>
                  )}

                  {editVideoError && (
                    <p className="mt-2 text-xs font-bold text-red-600 bg-red-50 rounded-xl px-3 py-2">
                      {editVideoError}
                    </p>
                  )}
                </div>
              )}
              {editType !== 'signboards' && (
                <label className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-3 cursor-pointer transition-all ${editForm.isPrivate ? 'border-amber-300 bg-amber-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'}`}>
                  <input
                    type="checkbox"
                    checked={editForm.isPrivate}
                    onChange={e => setEditForm({ ...editForm, isPrivate: e.target.checked })}
                    className="mt-0.5 w-5 h-5 accent-amber-600 cursor-pointer shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-gray-800">🔒 나만 보기(비공개)</span>
                    <span className="block text-xs text-gray-500 mt-0.5">체크하면 관리자로 로그인했을 때만 보이고, 일반 방문자 화면과 공유 링크에서 숨겨집니다.</span>
                  </span>
                </label>
              )}
              {editItem.editHistory && editItem.editHistory.length > 0 && (
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-2">수정 이력</p>
                  {editItem.editHistory.map((h:any,i:number) => (
                    <p key={i} className="text-xs text-gray-500">{h.date} - {h.note}</p>
                  ))}
                </div>
              )}
            </div>
            <button onClick={handleEdit} disabled={isEditing} className="w-full bg-blue-600 text-white font-black py-4 rounded-xl hover:bg-blue-700 transition-all text-lg">
              {isEditing ? '저장 중...' : '💾 수정 저장'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
