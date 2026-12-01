
const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface UsuarioAPI {
  user_id: number | string;
  first_name: string;
  paternal_last_name: string;
  maternal_last_name?: string | null;
  email: string;
  phone?: string | null;
  role: string;
  status: string;
  branch_id?: number | null;
}

export async function getUsers(token: string) {
  const response = await fetch(`${API_URL}/users`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Error al consultar usuarios");
  }

  return result.data as UsuarioAPI[];
}
