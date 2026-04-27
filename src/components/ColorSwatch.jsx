export function ColorSwatch({ color, size = 16, selected = false, onClick }) {
  return (
    <span
      className={`inline-block rounded-full border cursor-pointer transition-transform ${selected ? 'scale-125 ring-2 ring-offset-1 ring-gray-600' : 'hover:scale-110'}`}
      style={{
        width: size,
        height: size,
        backgroundColor: color.hex,
        borderColor: color.hex === '#ffffff' || color.hex === '#ffffe0' ? '#ccc' : 'rgba(0,0,0,0.15)',
        flexShrink: 0,
      }}
      title={color.name}
      onClick={onClick}
    />
  )
}

export function ColorSwatchRow({ colors, max = 8, selectedColor, onSelect }) {
  const visible = colors.slice(0, max)
  const overflow = colors.length - max
  return (
    <div className="flex flex-wrap gap-1 items-center">
      {visible.map(c => (
        <ColorSwatch
          key={c.name}
          color={c}
          selected={selectedColor === c.name}
          onClick={onSelect ? () => onSelect(c) : undefined}
        />
      ))}
      {overflow > 0 && (
        <span className="text-xs text-gray-500 ml-1">+{overflow} more</span>
      )}
    </div>
  )
}
