"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "./cloud";

type Person = {
  id: string;
  email: string;
  access: boolean;
  admin: boolean;
};

/** Who can see the reports. Shown only to the owner. */
export default function People() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (body: object) => {
    setBusy(true);
    setMessage("");
    const { data, error } = await supabase!.functions.invoke("people", {
      body,
    });
    setBusy(false);
    if (!error) {
      setPeople(data.people);
      return true;
    }
    // The function explains itself; a network failure has no response body.
    const reason = await error.context?.json?.().catch(() => null);
    setMessage(reason?.error ?? "Could not reach the server.");
    return false;
  }, []);

  // The database lets each person read only their own row.
  useEffect(() => {
    supabase!
      .from("staff")
      .select("is_admin")
      .then(({ data }) => {
        if (data?.[0]?.is_admin) call({ action: "list" });
      });
  }, [call]);

  if (!people) return message ? <p role="alert">{message}</p> : null;

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (await call({ action: "add", email })) {
      setMessage(`Added ${email}. They can now sign in with Google.`);
      setEmail("");
    }
  };

  const remove = (person: Person) => {
    if (!window.confirm(`Remove ${person.email}? They will lose access.`))
      return;
    call({ action: "remove", id: person.id });
  };

  return (
    <div className="people">
      <h3>People</h3>
      <ul>
        {people.map((person) => (
          <li key={person.id}>
            <span>
              {person.email}
              {person.admin ? " (owner)" : person.access ? "" : " (no access)"}
            </span>
            {!person.admin && !person.access && (
              <button
                type="button"
                disabled={busy}
                onClick={() => call({ action: "add", email: person.email })}
              >
                Give access
              </button>
            )}
            {!person.admin && (
              <button
                type="button"
                disabled={busy}
                onClick={() => remove(person)}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={add}>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Their Google email"
          aria-label="Their Google email"
        />
        <button type="submit" disabled={busy}>
          Add person
        </button>
      </form>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
