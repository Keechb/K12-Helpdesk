"use client";

export function LocationFilterSelect({
  buildings,
  value,
}: {
  buildings: { id: string; name: string }[];
  value: string;
}) {
  return (
    <select
      name="location"
      className="select-sm"
      defaultValue={value}
      aria-label="Filter users by location"
      title="Filter users by location"
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
    >
      <option value="">All locations</option>
      {buildings.map((building) => (
        <option key={building.id} value={building.id}>
          {building.name}
        </option>
      ))}
    </select>
  );
}
