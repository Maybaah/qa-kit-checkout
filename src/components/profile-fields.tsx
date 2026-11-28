type Profile = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  location?: string;
};

export function ProfileFields({ value = {} }: { value?: Profile }) {
  return (
    <div className="form-grid">
      <label className="label">
        First name
        <input className="input" name="firstName" defaultValue={value.firstName} autoComplete="given-name" required />
      </label>
      <label className="label">
        Last name
        <input className="input" name="lastName" defaultValue={value.lastName} autoComplete="family-name" required />
      </label>
      <label className="label">
        Email
        <input className="input" name="email" type="email" defaultValue={value.email} autoComplete="email" required />
      </label>
      <label className="label">
        Phone
        <input className="input" name="phone" type="tel" defaultValue={value.phone} autoComplete="tel" />
      </label>
      <label className="label" style={{ gridColumn: "1 / -1" }}>
        Address or desk
        <input className="input" name="location" defaultValue={value.location} placeholder="Warsaw, desk 4B" />
      </label>
    </div>
  );
}
