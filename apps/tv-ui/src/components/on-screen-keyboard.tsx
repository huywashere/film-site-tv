import { Backspace, MagnifyingGlass, Microphone, Trash } from '@phosphor-icons/react';
import { useLayoutEffect, useRef, useState } from 'react';

type OnScreenKeyboardProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  focusRowOffset?: number;
};

const KEYBOARD_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F'],
  ['G', 'H', 'I', 'J', 'K', 'L'],
  ['M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X'],
  ['Y', 'Z', '0', '1', '2', '3'],
  ['4', '5', '6', '7', '8', '9'],
];

const QUICK_SEARCH_CHIPS = [
  'Hành động',
  'Hàn Quốc',
  'Anime',
  'Chiếu rạp',
  'Kinh dị',
  'Cổ trang',
];

type SpeechRecognitionResultLike = {
  results: Array<Array<{ transcript: string }>>;
};

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (event: SpeechRecognitionResultLike) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function OnScreenKeyboard({
  value,
  onChange,
  onSubmit,
  focusRowOffset = 1,
}: OnScreenKeyboardProps) {
  const [isListening, setIsListening] = useState(false);
  const [hasSpeechSupport] = useState(
    () => typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window),
  );

  // Build on the latest text, not the last rendered one: quick presses on a
  // remote arrive before React re-renders, and each one dropped the previous.
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  }, [value]);
  const update = (next: string) => {
    latest.current = next;
    onChange(next);
  };

  const handleKeyClick = (char: string) => {
    update(latest.current + char);
  };

  const handleBackspace = () => {
    update(latest.current.slice(0, -1));
  };

  const handleClear = () => {
    update('');
  };

  const handleSpace = () => {
    update(latest.current + ' ');
  };

  const handleVoiceSearch = () => {
    if (!hasSpeechSupport) return;
    try {
      const windowObj = window as unknown as {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
      };
      const RecognitionClass = windowObj.SpeechRecognition || windowObj.webkitSpeechRecognition;
      if (!RecognitionClass) return;
      const recognition = new RecognitionClass();
      recognition.lang = 'vi-VN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsListening(true);
      recognition.onresult = (event: SpeechRecognitionResultLike) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          onChange(transcript);
          if (onSubmit) onSubmit();
        }
        setIsListening(false);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  return (
    <div className="tv-osk-container" aria-label="Bàn phím TV">
      {/* Search Input Bar Display */}
      <div className="tv-osk-search-bar">
        <MagnifyingGlass size={26} weight="bold" className="tv-osk-search-icon" />
        <div className="tv-osk-search-text">
          {value ? (
            <span className="tv-osk-query">{value}</span>
          ) : (
            <span className="tv-osk-placeholder">Tìm kiếm phim, diễn viên...</span>
          )}
          <span className="tv-osk-caret" />
        </div>
        {value ? (
          <button
            type="button"
            className="tv-osk-action-btn"
            data-tv-focusable="true"
            data-focus-id="osk-action-clear"
            data-focus-row={focusRowOffset}
            onClick={handleClear}
            title="Xóa trắng"
          >
            <Trash size={20} weight="bold" />
          </button>
        ) : null}
        {hasSpeechSupport && (
          <button
            type="button"
            className={`tv-osk-action-btn ${isListening ? 'listening' : ''}`}
            data-tv-focusable="true"
            data-focus-id="osk-action-mic"
            data-focus-row={focusRowOffset}
            onClick={handleVoiceSearch}
            title="Tìm bằng giọng nói"
          >
            <Microphone size={20} weight={isListening ? 'fill' : 'bold'} />
          </button>
        )}
      </div>

      {/* Quick Search Chips */}
      <div className="tv-osk-chips-row">
        {QUICK_SEARCH_CHIPS.map((chip, index) => (
          <button
            key={chip}
            type="button"
            className="tv-osk-chip"
            data-tv-focusable="true"
            data-focus-id={`osk-chip-${index}`}
            data-focus-row={focusRowOffset + 1}
            onClick={() => {
              onChange(chip);
              if (onSubmit) onSubmit();
            }}
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Grid Keyboard Layout */}
      <div className="tv-osk-grid">
        {KEYBOARD_ROWS.map((row, rowIndex) => (
          <div key={`row-${rowIndex}`} className="tv-osk-row">
            {row.map((char) => (
              <button
                key={char}
                type="button"
                className="tv-osk-key"
                data-tv-focusable="true"
                data-focus-id={`osk-key-${char}`}
                data-focus-row={focusRowOffset + 2 + rowIndex}
                onClick={() => handleKeyClick(char)}
              >
                {char}
              </button>
            ))}
          </div>
        ))}

        {/* Function Keys Row */}
        <div className="tv-osk-row tv-osk-func-row">
          <button
            type="button"
            className="tv-osk-key tv-osk-space-key"
            data-tv-focusable="true"
            data-focus-id="osk-key-space"
            data-focus-row={focusRowOffset + 2 + KEYBOARD_ROWS.length}
            onClick={handleSpace}
          >
            Dấu cách
          </button>
          <button
            type="button"
            className="tv-osk-key tv-osk-backspace-key"
            data-tv-focusable="true"
            data-focus-id="osk-key-backspace"
            data-focus-row={focusRowOffset + 2 + KEYBOARD_ROWS.length}
            onClick={handleBackspace}
            title="Xóa ký tự"
          >
            <Backspace size={22} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}
