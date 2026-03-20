
import React from 'react';
import { icons } from '../icons'; 
import { brandIcons } from '../brand/iconManifest';

interface IconProps extends React.SVGAttributes<SVGElement | HTMLImageElement> {
  name: string;
  size?: number | string;
}

export const Icon: React.FC<IconProps> = ({ name, className, size = 24, ...props }) => {
  if (!name) return null;

  if (name.startsWith('data:image') || name.startsWith('http')) {
    return (
      <img 
        src={name} 
        alt="icon" 
        className={`inline-block object-contain ${className}`}
        style={{ width: size, height: size }}
        {...(props as any)}
      />
    );
  }

  const rawSvg = brandIcons[name];
  if (rawSvg) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        width={size}
        height={size}
        className={className}
        {...props}
        dangerouslySetInnerHTML={{ __html: rawSvg }}
      />
    );
  }

  const base64Data = icons[name];

  if (!base64Data) {
    console.warn(`Icon not found or is a placeholder: ${name}`);
    return <div className={`inline-block border border-orange-500 rounded ${className}`} style={{ width: size, height: size }} title={`Icon not found: ${name}`} />;
  }

  let svgInnerHtml: string;
  try {
    svgInnerHtml = atob(base64Data);
  } catch (e) {
    console.error(`Failed to decode base64 for icon: ${name}`, e);
    return <div className={`inline-block border border-red-500 rounded ${className}`} style={{ width: size, height: size }} title={`Invalid base64 for icon: ${name}`} />;
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      className={className}
      {...props}
      dangerouslySetInnerHTML={{ __html: svgInnerHtml }}
    />
  );
};

export default Icon;
