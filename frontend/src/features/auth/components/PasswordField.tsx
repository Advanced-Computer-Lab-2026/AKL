import { Eye, EyeOff } from "lucide-react";
import * as React from "react";

import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";

interface PasswordFieldProps
  extends Omit<React.ComponentProps<typeof TextField>, "type" | "endSlot"> {
  toggleRef?: React.Ref<HTMLButtonElement>;
}

export function PasswordField({
  disabled,
  toggleRef,
  ...props
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = React.useState(false);
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <TextField
      {...props}
      disabled={disabled}
      type={isVisible ? "text" : "password"}
      endSlot={
        <Button
          ref={toggleRef}
          type="button"
          variant="ghost"
          size="icon-lg"
          disabled={disabled}
          aria-label={isVisible ? "Hide password" : "Show password"}
          aria-pressed={isVisible}
          aria-controls={props.id}
          onClick={() => setIsVisible((current) => !current)}
        >
          <Icon />
        </Button>
      }
    />
  );
}
