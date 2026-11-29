import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Formato } from './Formato';

describe('formato de los textos de ayuda', () => {
  it('párrafos, listas y negritas, sin HTML', () => {
    const { container } = render(<Formato texto={'Primero **importante**.\n\n- uno\n- **dos**\n\n<b>no</b>'} />);
    expect(container.querySelectorAll('p')).toHaveLength(2);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('importante').tagName).toBe('STRONG');
    expect(screen.getByText('dos').tagName).toBe('STRONG');
    // El HTML queda como texto.
    expect(screen.getByText('<b>no</b>')).toBeInTheDocument();
  });
});
