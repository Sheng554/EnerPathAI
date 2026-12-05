import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BasemapControl } from '@/features/gis/BasemapControl';
import { basemap } from '@/features/gis/mapStyle';
import { useGis } from '@/stores/gis';
import { resetDemo } from '@/stores/reset';

function SourcePicker() {
  const gis = useGis();
  return <BasemapControl current={basemap(gis.mapStyle)} offline={false} multiSelect={false} measuring={false} onChange={gis.setMapStyle} onLayers={vi.fn()} onMultiSelect={vi.fn()} onMeasure={vi.fn()} />;
}

beforeEach(() => act(() => resetDemo()));

describe('map source control', () => {
  it('changes the live source, closes the menu and keeps the factory and layers selected', async () => {
    act(() => {
      useGis.getState().selectFactory('FAC-02', 'FEAT-PROPOSED-B');
      useGis.getState().toggleLayer('zones');
    });
    const layers = { ...useGis.getState().layers };
    const user = userEvent.setup();
    render(<SourcePicker />);
    const trigger = screen.getByRole('button', { name: 'Map source' });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitemradio', { name: 'Clean light map' }));
    expect(trigger).toHaveTextContent('Clean light map');
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(useGis.getState().mapStyle).toBe('light');
    expect(useGis.getState().selectedFactoryId).toBe('FAC-02');
    expect(useGis.getState().layers).toEqual(layers);
  });

  it('supports Escape and does not offer unconfigured satellite imagery as selectable', async () => {
    const user = userEvent.setup();
    render(<SourcePicker />);
    const trigger = screen.getByRole('button', { name: 'Map source' });
    await user.click(trigger);
    expect(screen.getByRole('menuitemradio', { name: /Satellite/ })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
