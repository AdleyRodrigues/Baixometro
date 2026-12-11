import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground font-semibold shadow-sm shadow-primary/15 hover:bg-primary/90 active:bg-primary/80',
        secondary:
          'bg-secondary text-foreground border border-border hover:bg-accent hover:text-foreground active:bg-accent',
        outline:
          'border border-border bg-transparent text-foreground hover:bg-secondary hover:text-foreground active:bg-accent',
        ghost:
          'text-muted-foreground hover:bg-secondary hover:text-foreground active:bg-accent',
        destructive:
          'bg-red-500/15 text-destructive border border-red-500/30 hover:bg-red-500/25 active:bg-red-500/30',
      },
      size: {
        default: 'min-h-[44px] h-11 px-4 py-2',
        sm: 'min-h-[38px] h-9 rounded-md px-3 text-xs',
        lg: 'min-h-[48px] h-12 rounded-lg px-5 text-sm',
        icon: 'min-h-[44px] h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

export { Button, buttonVariants };
