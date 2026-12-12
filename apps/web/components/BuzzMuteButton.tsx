export type BuzzMuteControl = {
  muted: boolean;
  onToggle: () => void;
};

export default function BuzzMuteButton({ muted, onToggle }: BuzzMuteControl) {
  return (
    <button type="button" className="ml-auto min-h-11 shrink-0 rounded-chip border border-line px-2 text-xs text-purple"
      onClick={onToggle}>
      {muted ? "Unmute Buzz" : "Mute Buzz"}
    </button>
  );
}
