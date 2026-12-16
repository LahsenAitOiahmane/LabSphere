import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageSwitch } from './LanguageSwitch';
import * as i18n from './i18n';

afterEach(() => vi.restoreAllMocks());

describe('LanguageSwitch', () => {
  it('shows French as the current language and offers Arabic', () => {
    const setLang = vi.spyOn(i18n, 'setLang').mockImplementation(() => {});
    render(<LanguageSwitch />);
    expect(screen.getByRole('group', { name: 'Langue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Français' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const arabic = screen.getByRole('button', { name: 'العربية' });
    expect(arabic).toHaveAttribute('aria-pressed', 'false');
    expect(arabic).toHaveAttribute('lang', 'ar');
    fireEvent.click(arabic);
    expect(setLang).toHaveBeenCalledWith('ar');
  });
});
