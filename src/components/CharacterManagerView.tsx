import { useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus, Volume2 } from 'lucide-react';
import {
  AccessoryStyleId,
  CharacterProfile,
  FacialExpressionId,
  HatStyleId,
} from '../types/studio';
import {
  ACCESSORY_OPTIONS,
  EXPRESSION_OPTIONS,
  HAT_OPTIONS,
} from '../lib/catalog';
import { makeId } from '../lib/studioMath';
import { speakDialogue } from '../lib/audioEngine';
import { fetchElevenLabsVoices, requestElevenLabsSpeech, ElevenLabsVoice } from '../lib/apiClient';
import { CharacterAvatarSvg } from './BlockyPreviews';

interface CharacterManagerViewProps {
  characters: CharacterProfile[];
  selectedVoiceURI: string;
  onSaveCharacter: (character: CharacterProfile) => Promise<void>;
  onDeleteCharacter: (id: string) => Promise<void>;
  onAddCharacterToActiveScene: (character: CharacterProfile) => void;
}

const SKIN_SWATCHES = ['#f6d5b0', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#fde047'];
const SHIRT_SWATCHES = ['#2563eb', '#f97316', '#10b981', '#dc2626', '#7c3aed', '#0f172a', '#ec4899'];

export function CharacterManagerView({
  characters,
  selectedVoiceURI,
  onSaveCharacter,
  onDeleteCharacter,
  onAddCharacterToActiveScene,
}: CharacterManagerViewProps) {
  const [selectedId, setSelectedId] = useState<string>(characters[0]?.id || '');
  const [elevenVoices, setElevenVoices] = useState<ElevenLabsVoice[]>([]);
  const [elevenVoicesError, setElevenVoicesError] = useState('');

  useEffect(() => {
    let active = true;
    fetchElevenLabsVoices()
      .then((voices) => { if (active) setElevenVoices(voices); })
      .catch((error) => { if (active) setElevenVoicesError(error instanceof Error ? error.message : 'Daftar suara belum tersedia.'); });
    return () => { active = false; };
  }, []);
  const activeChar = characters.find((c) => c.id === selectedId) || characters[0];

  const handleCreateNew = async () => {
    const newChar: CharacterProfile = {
      id: makeId('char'),
      name: `Karakter ${characters.length + 1}`,
      role: 'Pemeran Baru',
      skinColor: '#f1c27d',
      shirtColor: '#ef4444',
      pantsColor: '#1e293b',
      hatStyle: 'cap',
      hatColor: '#1d4ed8',
      accessory: 'none',
      defaultExpression: 'happy',
      voicePitch: 1,
      voiceRate: 1,
      createdAt: new Date().toISOString(),
    };
    await onSaveCharacter(newChar);
    setSelectedId(newChar.id);
  };

  const patchActive = (partial: Partial<CharacterProfile>) => {
    if (!activeChar) return;
    void onSaveCharacter({ ...activeChar, ...partial });
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Character Manager</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Atur tampilan blok, aksesori, ekspresi, dan suara karakter. Tersimpan otomatis di IndexedDB.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateNew}
          className="flex min-h-[44px] items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Karakter Baru
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Character roster */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 content-start">
          {characters.map((ch) => {
            const isSelected = ch.id === activeChar?.id;
            return (
              <div
                key={ch.id}
                className={`flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                  isSelected
                    ? 'border-orange-500/60 bg-[#1b1f29]'
                    : 'border-white/10 bg-[#171a21] hover:border-white/20'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(ch.id)}
                  className="flex flex-1 min-w-0 items-center gap-3 text-left"
                >
                  <CharacterAvatarSvg character={ch} size={58} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{ch.name}</p>
                    <p className="text-xs text-slate-400 truncate">{ch.role}</p>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Masukkan ${ch.name} ke scene aktif`}
                  onClick={() => onAddCharacterToActiveScene(ch)}
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-white/10 bg-[#1f242e] text-slate-200 hover:border-orange-500/50 hover:text-orange-400"
                >
                  <UserPlus className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Character editor */}
        {activeChar && (
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#171a21] p-5 space-y-5">
            <div className="flex flex-col sm:flex-row items-center gap-5 border-b border-white/8 pb-5">
              <CharacterAvatarSvg character={activeChar} size={116} />
              <div className="flex-1 w-full space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="char-name" className="mb-1 block text-xs font-medium text-slate-300">
                      Nama Karakter
                    </label>
                    <input
                      id="char-name"
                      type="text"
                      value={activeChar.name}
                      onChange={(e) => patchActive({ name: e.target.value })}
                      className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-sm text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="char-role" className="mb-1 block text-xs font-medium text-slate-300">
                      Peran
                    </label>
                    <input
                      id="char-role"
                      type="text"
                      value={activeChar.role}
                      onChange={(e) => patchActive({ role: e.target.value })}
                      className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-sm text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onAddCharacterToActiveScene(activeChar)}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 text-xs font-semibold text-white hover:bg-orange-400"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Tambah ke Scene Aktif
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakDialogue(
                        `Halo, nama saya ${activeChar.name}. Saya adalah ${activeChar.role}.`,
                        activeChar,
                        selectedVoiceURI
                      )
                    }
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/12 bg-[#1f242e] px-3.5 text-xs font-medium text-slate-200 hover:bg-[#2a3140]"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-orange-400" />
                    Tes Suara
                  </button>
                  {characters.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteCharacter(activeChar.id);
                        const next = characters.find((c) => c.id !== activeChar.id);
                        if (next) setSelectedId(next.id);
                      }}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1f242e] px-3 text-xs font-medium text-rose-300 hover:border-rose-500/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="mb-2 text-xs font-medium text-slate-300">Warna Kulit</p>
                <div className="flex flex-wrap gap-2">
                  {SKIN_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Pilih warna kulit ${hex}`}
                      onClick={() => patchActive({ skinColor: hex })}
                      className={`h-9 w-9 rounded-full border-2 transition-transform ${
                        activeChar.skinColor === hex
                          ? 'border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-slate-300">Warna Baju</p>
                <div className="flex flex-wrap gap-2">
                  {SHIRT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Pilih warna baju ${hex}`}
                      onClick={() => patchActive({ shirtColor: hex })}
                      className={`h-9 w-9 rounded-full border-2 transition-transform ${
                        activeChar.shirtColor === hex
                          ? 'border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="char-hat" className="mb-1 block text-xs font-medium text-slate-300">
                  Rambut / Topi
                </label>
                <select
                  id="char-hat"
                  value={activeChar.hatStyle}
                  onChange={(e) => patchActive({ hatStyle: e.target.value as HatStyleId })}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white"
                >
                  {HAT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="char-accessory" className="mb-1 block text-xs font-medium text-slate-300">
                  Aksesori
                </label>
                <select
                  id="char-accessory"
                  value={activeChar.accessory}
                  onChange={(e) =>
                    patchActive({ accessory: e.target.value as AccessoryStyleId })
                  }
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white"
                >
                  {ACCESSORY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="char-expression" className="mb-1 block text-xs font-medium text-slate-300">
                  Ekspresi Default
                </label>
                <select
                  id="char-expression"
                  value={activeChar.defaultExpression}
                  onChange={(e) =>
                    patchActive({ defaultExpression: e.target.value as FacialExpressionId })
                  }
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white"
                >
                  {EXPRESSION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0f1115] p-3">
              <div>
                <label htmlFor="char-elevenlabs-voice" className="mb-1 block text-xs font-medium text-slate-300">
                  ElevenLabs Voice ID (opsional)
                </label>
                <select
                  id="char-elevenlabs-voice"
                  value={activeChar.elevenLabsVoiceId || ''}
                  onChange={(e) => patchActive({ elevenLabsVoiceId: e.target.value || undefined })}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#171a21] px-3 text-xs text-white"
                >
                  <option value="">Gunakan suara browser / fallback</option>
                  {elevenVoices.map((voice) => (
                    <option key={voice.voice_id} value={voice.voice_id}>{voice.name}{voice.category ? ` — ${voice.category}` : ''}</option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="ElevenLabs Voice ID manual"
                  value={activeChar.elevenLabsVoiceId || ''}
                  onChange={(e) => patchActive({ elevenLabsVoiceId: e.target.value.trim() || undefined })}
                  placeholder="Atau tempel Voice ID secara manual"
                  className="mt-2 h-10 w-full rounded-xl border border-white/12 bg-[#171a21] px-3 text-xs text-white placeholder:text-slate-500"
                />
                <p className="mt-1 text-[11px] text-slate-500">Voice ID ini digunakan untuk dialog karakter ini. API Key tetap disimpan aman di server.</p>
                {elevenVoicesError && <p className="text-[11px] text-amber-300">{elevenVoicesError}</p>}
              </div>
              <button
                type="button"
                disabled={!activeChar.elevenLabsVoiceId}
                onClick={async () => {
                  try {
                    const audioBlob = await requestElevenLabsSpeech(`Halo, nama saya ${activeChar.name}. Saya adalah ${activeChar.role}.`, activeChar.elevenLabsVoiceId || '');
                    const url = URL.createObjectURL(audioBlob);
                    const audio = new Audio(url);
                    audio.onended = () => URL.revokeObjectURL(url);
                    audio.onerror = () => URL.revokeObjectURL(url);
                    await audio.play();
                  } catch (error) {
                    window.alert(error instanceof Error ? error.message : 'Gagal memutar tes suara ElevenLabs.');
                  }
                }}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-orange-500/15 text-xs font-semibold text-orange-200 disabled:opacity-40"
              >
                <Volume2 className="h-4 w-4" />
                Tes Suara ElevenLabs
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/8">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="char-pitch" className="text-slate-300">Nada Suara (Pitch)</label>
                  <span className="font-mono tabular-nums text-slate-400">
                    {activeChar.voicePitch.toFixed(2)}
                  </span>
                </div>
                <input
                  id="char-pitch"
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={activeChar.voicePitch}
                  onChange={(e) => patchActive({ voicePitch: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="char-rate" className="text-slate-300">Kecepatan Suara</label>
                  <span className="font-mono tabular-nums text-slate-400">
                    {activeChar.voiceRate.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="char-rate"
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={activeChar.voiceRate}
                  onChange={(e) => patchActive({ voiceRate: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
