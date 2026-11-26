/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Mic, 
  Square, 
  X, 
  Sparkles, 
  Copy, 
  Check, 
  UploadCloud, 
  Volume2, 
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { transcribeAudioWithGemini } from '../services/geminiService';

interface AudioTranscriberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyTranscript?: (text: string) => void;
  title?: string;
  applyButtonLabel?: string;
}

export const AudioTranscriberModal: React.FC<AudioTranscriberModalProps> = ({
  isOpen,
  onClose,
  onApplyTranscript,
  title = 'Gemini Audio Transcriber',
  applyButtonLabel = 'Insert into Post',
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      handleReset();
    }
  }, [isOpen]);

  const handleReset = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
    setRecordingSeconds(0);
    setTranscribing(false);
    setError('');
    setAudioUrl(null);
  };

  const startRecording = async () => {
    setError('');
    setTranscript('');
    setAudioUrl(null);
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const options = { mimeType: 'audio/webm' };
      const recorder = MediaRecorder.isTypeSupported('audio/webm')
        ? new MediaRecorder(stream, options)
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        // Send to Gemini 3.5 Transcribe
        await performTranscription(audioBlob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250); // slices of 250ms
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Microphone error:', err);
      setError(
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? 'Microphone permission was denied. Please allow microphone access in your browser settings.'
          : 'Could not access microphone: ' + (err.message || 'Please check your audio device.')
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const performTranscription = async (blob: Blob) => {
    setTranscribing(true);
    setError('');
    try {
      const result = await transcribeAudioWithGemini(blob);
      setTranscript(result);
    } catch (err: any) {
      console.error('Transcription error:', err);
      setError(err?.message || 'Gemini 3.5 Transcribe could not transcribe this audio.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|ogg|m4a|webm|aac)$/i)) {
      setError('Please choose a valid audio file (.mp3, .wav, .m4a, .webm, etc.)');
      return;
    }

    setAudioUrl(URL.createObjectURL(file));
    performTranscription(file);
  };

  const handleCopy = () => {
    if (!transcript) return;
    navigator.clipboard.writeText(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    if (onApplyTranscript && transcript) {
      onApplyTranscript(transcript);
      onClose();
    }
  };

  if (!isOpen) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#1877f2] to-blue-400 flex items-center justify-center text-white shadow-sm">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
                {title}
                <span className="text-[10px] bg-blue-100 dark:bg-blue-900/60 text-[#1877f2] dark:text-blue-300 font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                  gemini-3.5-transcribe
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Speak naturally or upload an audio file for speech-to-text
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c] flex items-center justify-center text-gray-500 dark:text-gray-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{error}</div>
            </div>
          )}

          {/* Central Recording Controls */}
          <div className="flex flex-col items-center justify-center py-4 space-y-4">
            <div className="relative">
              {isRecording && (
                <>
                  <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping scale-150" />
                  <div className="absolute -inset-3 rounded-full border-2 border-red-500/40 animate-pulse" />
                </>
              )}

              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                disabled={transcribing}
                className={`relative w-20 h-20 rounded-full flex flex-col items-center justify-center text-white transition-all shadow-lg cursor-pointer ${
                  isRecording 
                    ? 'bg-red-600 hover:bg-red-700 ring-4 ring-red-300 dark:ring-red-900' 
                    : 'bg-[#1877f2] hover:bg-[#166fe5] hover:scale-105 active:scale-95'
                } disabled:opacity-50`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-7 h-7 fill-current" />
                    <span className="text-[10px] font-bold uppercase tracking-wider mt-0.5">Stop</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-8 h-8" />
                    <span className="text-[10px] font-bold uppercase tracking-wider mt-0.5">Record</span>
                  </>
                )}
              </button>
            </div>

            {/* Timer & Status */}
            <div className="text-center space-y-1">
              <div className="font-mono text-xl font-extrabold text-gray-900 dark:text-white">
                {formatTimer(recordingSeconds)}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isRecording 
                  ? 'Listening to your microphone... Click Stop when finished.' 
                  : transcribing 
                    ? 'Gemini 3.5 is transcribing your audio...' 
                    : 'Press Record to speak, or upload an audio clip below'}
              </p>
            </div>

            {/* Live Audio playback preview if recorded */}
            {audioUrl && !isRecording && (
              <div className="w-full max-w-sm bg-gray-50 dark:bg-[#18191a] p-2.5 rounded-xl border border-gray-200 dark:border-[#393a3b] flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <audio src={audioUrl} controls className="w-full h-8" />
              </div>
            )}
          </div>

          {/* Transcribing state */}
          {transcribing && (
            <div className="p-4 bg-blue-50/80 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900 flex items-center justify-center gap-3">
              <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-semibold text-blue-800 dark:text-blue-200">
                Processing speech with gemini-3.5-transcribe...
              </span>
            </div>
          )}

          {/* Transcript Display Box */}
          {transcript && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  Transcribed Text
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={4}
                className="w-full p-3 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2] resize-y"
                placeholder="Transcribed text will appear here. You can edit it directly."
              />
            </div>
          )}

          {/* Alternative File Upload */}
          <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Have an audio file instead?
            </span>
            <input
              type="file"
              ref={fileInputRef}
              accept="audio/*"
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording || transcribing}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-700 dark:text-gray-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload Audio</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-[#393a3b] bg-gray-50/50 dark:bg-[#18191a]/50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
          >
            Close
          </button>

          {onApplyTranscript && (
            <button
              type="button"
              onClick={handleApply}
              disabled={!transcript.trim() || isRecording || transcribing}
              className="px-4 py-2 rounded-xl bg-[#1877f2] hover:bg-[#166fe5] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm disabled:opacity-50 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{applyButtonLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
