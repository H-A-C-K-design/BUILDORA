import Image from "next/image";

interface BuildoraLogoProps {
  size?: number;
  className?: string;
  priority?: boolean;
}

export default function BuildoraLogo({
  size = 28,
  className = "",
  priority = false,
}: BuildoraLogoProps) {
  return (
    <Image
      src="/images/buildora-logo.png"
      alt="Buildora AI logo"
      width={size}
      height={size}
      priority={priority}
      className={`object-contain shrink-0 select-none ${className}`}
    />
  );
}
