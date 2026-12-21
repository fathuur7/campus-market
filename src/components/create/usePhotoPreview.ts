"use client";

import { useEffect, useRef, useState } from "react";

export interface PhotoPreviewState {
  file: File | null;
  previewUrl: string;
  error?: string;
  selectFile: (file: File) => string;
  setError: (message: string) => void;
  clear: () => void;
}

export function usePhotoPreview(): PhotoPreviewState {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setErrorState] = useState<string | undefined>();
  const activeUrlRef = useRef("");

  function revokeActive() {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = "";
    }
  }

  useEffect(() => revokeActive, []);

  function selectFile(picked: File): string {
    revokeActive();
    const nextUrl = URL.createObjectURL(picked);
    activeUrlRef.current = nextUrl;
    setFile(picked);
    setPreviewUrl(nextUrl);
    setErrorState(undefined);
    return nextUrl;
  }

  function clear() {
    revokeActive();
    setFile(null);
    setPreviewUrl("");
    setErrorState(undefined);
  }

  return {
    file,
    previewUrl,
    error,
    selectFile,
    setError: (message: string) => setErrorState(message),
    clear,
  };
}
