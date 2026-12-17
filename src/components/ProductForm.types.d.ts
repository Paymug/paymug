import type { Product, ProductCategory } from "@/lib/types";

export interface ProductFormProps {
  product?: Product;
  storeCurrency: string;
  categories: ProductCategory[];
  /** Where the store is served from, for the embed code. */
  embedOrigin?: string;
}

export interface GitHubRepositoryOption {
  id: string;
  owner: string;
  name: string;
  fullName: string;
  url: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface GitHubRepositoriesResponse {
  connected: boolean;
  login?: string;
  repositories: GitHubRepositoryOption[];
  error?: string;
}
