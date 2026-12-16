import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  BarList,
  ChartLegend,
  SegmentBar,
  TrendChart,
  axisTicks,
  type TrendSeries,
} from './charts';

const series: TrendSeries[] = [
  { id: 'a', name: 'Préventives', color: '#2a78d6' },
  { id: 'b', name: 'Correctives', color: '#eb6834' },
];

const points = [
  { label: 'sept', longLabel: 'septembre 2026', values: [4, 1] },
  { label: 'oct', longLabel: 'octobre 2026', values: [6, 3] },
  { label: 'nov', longLabel: 'novembre 2026', values: [9, 2] },
];

describe('axisTicks', () => {
  it('returns round ticks that cover the maximum', () => {
    expect(axisTicks(9)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(axisTicks(34)).toEqual([0, 10, 20, 30, 40]);
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(axisTicks(120)).toEqual([0, 50, 100, 150]);
  });
});

describe('TrendChart', () => {
  it('reads values month by month with the keyboard', () => {
    render(
      <TrendChart label="Interventions" series={series} points={points} />,
    );
    const chart = screen.getByRole('group', { name: 'Interventions' });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    let tooltip = within(screen.getByRole('status'));
    expect(tooltip.getByText('novembre 2026')).toBeInTheDocument();
    expect(tooltip.getByText('9')).toBeInTheDocument();
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    tooltip = within(screen.getByRole('status'));
    expect(tooltip.getByText('septembre 2026')).toBeInTheDocument();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(
      within(screen.getByRole('status')).getByText('octobre 2026'),
    ).toBeInTheDocument();
    fireEvent.keyDown(chart, { key: 'Escape' });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(
      within(screen.getByRole('status')).getByText('septembre 2026'),
    ).toBeInTheDocument();
    fireEvent.blur(chart);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('follows the pointer and shows the unit and the reference line', () => {
    const { container } = render(
      <TrendChart
        label="Coût"
        series={[series[0]]}
        points={points}
        unit="k MAD"
        reference={{ value: 12, label: 'Budget 12 k MAD' }}
      />,
    );
    expect(screen.getByText('Budget 12 k MAD')).toBeInTheDocument();
    const svg = container.querySelector('svg')!;
    svg.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 236 }) as DOMRect;
    fireEvent.pointerMove(svg, { clientX: 620 });
    expect(
      within(screen.getByRole('status')).getByText('9 k MAD'),
    ).toBeInTheDocument();
    fireEvent.pointerMove(svg, { clientX: -50 });
    expect(
      within(screen.getByRole('status')).getByText('4 k MAD'),
    ).toBeInTheDocument();
    fireEvent.pointerLeave(svg);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders a single point without dividing by zero', () => {
    const { container } = render(
      <TrendChart label="Un mois" series={series} points={[points[0]]} />,
    );
    const svg = container.querySelector('svg')!;
    fireEvent.pointerMove(svg, { clientX: 300 });
    expect(
      within(screen.getByRole('status')).getByText('septembre 2026'),
    ).toBeInTheDocument();
    expect(container.querySelector('path')?.getAttribute('d')).not.toContain(
      'NaN',
    );
  });
});

describe('ChartLegend, BarList and SegmentBar', () => {
  it('names every series', () => {
    render(<ChartLegend series={series} />);
    expect(
      within(screen.getByRole('list', { name: 'Légende' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(2);
  });

  it('labels each bar with its value and dims unselected rows', () => {
    render(
      <BarList
        label="Conformité"
        max={100}
        rows={[
          { id: 'a', label: 'Chimie', value: 94.4, display: '94,4 %' },
          {
            id: 'b',
            label: 'Microscopie',
            value: 100,
            display: '100 %',
            detail: '19 / 19',
            dimmed: true,
          },
        ]}
      />,
    );
    const items = within(
      screen.getByRole('list', { name: 'Conformité' }),
    ).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('94,4 %');
    expect(items[1]).toHaveClass('bar-dimmed');
    expect(items[1]).toHaveTextContent('19 / 19');
  });

  it('handles an empty scale', () => {
    render(
      <BarList
        label="Vide"
        max={0}
        rows={[{ id: 'a', label: 'Aucun', value: 0, display: '0' }]}
      />,
    );
    expect(screen.getByRole('list', { name: 'Vide' })).toBeInTheDocument();
  });

  it('describes segments in text and hides empty ones', () => {
    render(
      <SegmentBar
        label="Parc"
        segments={[
          {
            id: 'ok',
            label: 'Fonctionnel',
            value: 3,
            tone: 'success',
            icon: null,
          },
          {
            id: 'ko',
            label: 'Hors service',
            value: 0,
            tone: 'danger',
            icon: null,
          },
        ]}
      />,
    );
    const bar = screen.getByRole('img', {
      name: 'Parc : Fonctionnel 3, Hors service 0',
    });
    expect(bar.children).toHaveLength(1);
    expect(screen.getByText('100 %')).toBeInTheDocument();
  });

  it('renders an all-zero segment bar', () => {
    render(
      <SegmentBar
        label="Vide"
        segments={[
          {
            id: 'ok',
            label: 'Fonctionnel',
            value: 0,
            tone: 'success',
            icon: null,
          },
        ]}
      />,
    );
    expect(screen.getByText('0 %')).toBeInTheDocument();
  });
});
