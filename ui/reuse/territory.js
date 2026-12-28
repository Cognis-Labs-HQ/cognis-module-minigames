// Shared by the authoritative room rules and the displayed map.
export function adjacent(left, right) {
    const horizontal = left.column - right.column;
    const vertical = left.row - right.row;
    return (
        Math.max(
            Math.abs(horizontal),
            Math.abs(vertical),
            Math.abs(horizontal + vertical),
        ) === 1
    );
}

export function canSelectTerritoryCell(cells, team, index) {
    if (!Number.isInteger(index) || (team !== 1 && team !== 2)) return false;
    const cell = cells[index];
    if (!cell) return false;
    return (
        cell.owner === team ||
        cells.some((other) => other.owner === team && adjacent(other, cell))
    );
}
