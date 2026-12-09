import type { ReactNode } from 'react';

interface PrimaryButtonProps {
  children: ReactNode;
  onClick?: () => void;
  wide?: boolean;
}

// Somebody made a shared button once. Three screens use it. The rest do not.
export function PrimaryButton({ children, onClick, wide }: PrimaryButtonProps) {
  return (
    <button
      className="PrimaryButton"
      onClick={onClick}
      style={{
        backgroundColor: '#1b74e9',
        color: '#ffffff',
        border: 'none',
        borderRadius: 5,
        padding: '10px 18px',
        fontSize: 15,
        fontWeight: 600,
        width: wide ? '100%' : undefined,
      }}
    >
      {children}
    </button>
  );
}
