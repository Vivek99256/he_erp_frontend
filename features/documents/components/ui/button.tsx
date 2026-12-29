import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/features/documents/lib/utils';

/** The ported screens' Button, written for HE's Tailwind 3 theme (same variant and size names as LMS-K12). */
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        outline: 'border-border bg-surface text-foreground hover:bg-primary-soft',
        secondary: 'bg-primary-soft text-foreground hover:bg-border',
        ghost: 'text-foreground hover:bg-primary-soft',
        destructive: 'bg-danger/10 text-danger hover:bg-danger/20',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: { default: 'h-9 px-3', xs: 'h-6 px-2 text-xs', sm: 'h-8 px-2.5 text-[0.8rem]', lg: 'h-10 px-4', icon: 'size-9', 'icon-xs': 'size-6', 'icon-sm': 'size-8', 'icon-lg': 'size-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = 'button', ...props }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size, className }))} {...props} />
));
Button.displayName = 'Button';

export { Button, buttonVariants };
