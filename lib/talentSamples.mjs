// The original public examples predate consistent is_test_profile flags.
// Match exact accounts, never a name, date or an entire UUID prefix.
const originalExamples = new Set([
  "dfe09c51-0808-4f26-8826-b4046eaf7892",
  "f3e59516-949a-4e2d-8962-ef6643156a94",
  "fcd38c5d-6e6f-4644-a79e-3cc4a889886e",
  "269417c6-ddcf-49b2-a443-8f23322be834",
  "584fa795-e51e-41c5-bfd4-baf17a90ae37",
  "9229f003-4bd4-40af-851e-aeebdf8610ee",
  "966d33ce-c1f4-48b0-ad0e-cf663fde0629",
  "ccf09146-701e-4373-909e-72536f1d2fc8",
  "140cfe0d-2602-4e2b-a97c-4d384d9279b9",
  "1f5fbd0d-d3f9-4c74-88d3-59881b5c7959",
]);

for (let index = 1; index <= 15; index += 1) {
  const suffix = String(index).padStart(2, "0");
  originalExamples.add("10000000-0000-4000-8000-0000000000" + suffix);
  originalExamples.add("8d1d53a9-c07a-4b26-bbb2-1000000000" + suffix);
}

export function isOriginalExample(id) {
  return originalExamples.has(String(id).toLowerCase());
}
