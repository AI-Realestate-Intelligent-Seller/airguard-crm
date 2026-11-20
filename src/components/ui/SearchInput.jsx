import { forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from './Field';
import { IconButton } from './Button';

const SearchInput = forwardRef(function SearchInput({ value, onChange, placeholder = 'Search…', className, ...props }, ref) {
  return (
    <Input
      ref={ref}
      type="search"
      icon={Search}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
      trailing={value ? <IconButton icon={X} label="Clear search" size="xs" onClick={() => onChange('')} /> : null}
      {...props}
    />
  );
});

export default SearchInput;
