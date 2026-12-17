import { useState, useRef, useEffect, useMemo } from "react";
import type { ReactNode, ChangeEvent, InputHTMLAttributes } from "react";
import type { VerificationFormData } from "../types/verification.types";
import { Ico } from "../../../../../assets/icons/CompanyIcons";
import toast from "react-hot-toast";
import type { LocationSuggestion } from "../../../../shared/components/LocationInput";
import LocationInput from "../../../../shared/components/LocationInput";

type FormErrors = Record<string, string>;
type Key = Exclude<keyof VerificationFormData, "document">;

const EMPTY: VerificationFormData = {
  companyName: "",
  regNumber: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  description: "",
  country: "",
  state: "",
  city: "",
  zip: "",
};

const REQUIRED: [Key, string][] = [
  ["companyName", "Company name"],
  ["regNumber", "Registration number"],
  ["email", "Email"],
  ["phone", "Phone number"],
  ["description", "Company description"],
  ["country", "Country"],
  ["state", "State"],
  ["city", "City"],
  ["zip", "ZIP / postal code"],
  ["address", "Business address"],
];

const control = (error?: string) =>
  `w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-700 placeholder-slate-400 outline-none transition focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 ${
    error
      ? "border-rose-300 bg-rose-50"
      : "border-slate-200 bg-white hover:border-slate-300"
  }`;

function Field({
  label,
  htmlFor,
  error,
  required = true,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5 min-w-0">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-slate-700"
      >
        {label}
        {required ? (
          <span className="text-rose-500"> *</span>
        ) : (
          <span className="font-normal text-slate-400"> (optional)</span>
        )}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-rose-600 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

function usePreview(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

function Upload({
  id,
  label,
  hint,
  types,
  maxMB,
  file,
  existing,
  existingName,
  error,
  onPick,
}: {
  id: string;
  label: string;
  hint: string;
  types: string[];
  maxMB: number;
  file: File | null;
  existing?: string;
  existingName?: string;
  error?: string;
  onPick: (file: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = usePreview(file);
  const src = preview || existing;
  const isPdf = file
    ? file.type === "application/pdf"
    : /\.pdf($|\?)/i.test(existing ?? "");

  const handle = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = ""; // allows picking the same file again
    if (!picked) return;
    if (!types.includes(picked.type))
      return void toast.error(`${label}: unsupported file type`);
    if (picked.size > maxMB * 1024 * 1024)
      return void toast.error(`${label}: maximum size is ${maxMB}MB`);
    onPick(picked);
  };

  return (
    <Field label={label} htmlFor={id} error={error}>
      {src &&
        (isPdf ? (
          <iframe
            src={src}
            title={`${label} preview`}
            className="w-full h-40 rounded-xl border border-slate-200"
          />
        ) : (
          <img
            src={src}
            alt={`${label} preview`}
            className="w-full h-32 object-contain rounded-xl border border-slate-200 bg-slate-50"
          />
        ))}
      <button
        id={id}
        type="button"
        onClick={() => ref.current?.click()}
        className={`w-full flex items-center justify-center gap-2 px-3 py-3 rounded-xl border-2 border-dashed text-sm transition-colors focus-visible:ring-2 focus-visible:ring-emerald-400 ${
          error
            ? "border-rose-300 bg-rose-50 text-rose-600"
            : "border-slate-200 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50"
        }`}
      >
        <Ico.Upload />
        <span className="truncate">
          {file
            ? file.name
            : existingName
              ? `${existingName} (click to replace)`
              : src
                ? "Replace file"
                : "Choose file"}
        </span>
      </button>
      <p className="text-xs text-slate-400">{hint}</p>
      <input
        ref={ref}
        type="file"
        accept={types.join(",")}
        onChange={handle}
        className="hidden"
      />
    </Field>
  );
}

export function VerifyForm({
  onSubmit,
  onClose,
  initialData,
  mode = "initial",
}: {
  onSubmit: (data: FormData) => void | Promise<void>;
  onClose: () => void;
  initialData?: VerificationFormData | null;
  mode?: "initial" | "edit";
}) {
  const [fd, setFd] = useState<VerificationFormData>({
    ...EMPTY,
    ...initialData,
  });
  const [docFile, setDocFile] = useState<File | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [err, setErr] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [locationSearch, setLocationSearch] = useState(
    [initialData?.city, initialData?.state, initialData?.country]
      .filter(Boolean)
      .join(", "),
  );

  const close = () => {
    if (!loading) onClose();
  };
  const clear = (...keys: string[]) =>
    setErr((prev) => {
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });

  // Only a picked suggestion changes the address fields; typing keeps them.
  const handleLocationSelect = (s: LocationSuggestion) => {
    setLocationSearch(s.label);
    setFd((prev) => ({
      ...prev,
      country: s.country || "",
      state: s.state || "",
      city: s.city || "",
      zip: s.postcode || "",
    }));
    clear("country", "state", "city", "zip");
  };

  const bind = (k: Key) => ({
    id: k,
    name: k,
    value: fd[k] ?? "",
    "aria-invalid": !!err[k],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = e.target;
      setFd((prev) => ({ ...prev, [k]: value }));
      clear(k);
    },
  });

  const text = (
    k: Key,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement>,
    required = true,
  ) => (
    <Field label={label} htmlFor={k} error={err[k]} required={required}>
      <input {...props} {...bind(k)} className={control(err[k])} />
    </Field>
  );

  const area = (k: Key, label: string, placeholder: string, rows: number) => (
    <Field label={label} htmlFor={k} error={err[k]}>
      <textarea
        {...bind(k)}
        rows={rows}
        placeholder={placeholder}
        className={`${control(err[k])} resize-none`}
      />
    </Field>
  );

  const validate = () => {
    const e: FormErrors = {};
    REQUIRED.forEach(([k, label]) => {
      if (!fd[k]?.trim()) e[k] = `${label} is required`;
    });
    if (!e.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fd.email.trim()))
      e.email = "Enter a valid email address";
    if (!e.phone && !/^\+?[\d\s\-()]{7,}$/.test(fd.phone.trim()))
      e.phone = "Enter a valid phone number";
    if (fd.website?.trim() && !/^https?:\/\/.+/i.test(fd.website.trim()))
      e.website = "URL must start with http:// or https://";
    if (!docFile && !initialData?.document)
      e.document = "Upload your registration document";
    if (!logo && !initialData?.profilePicture)
      e.logo = "Upload your company logo";
    setErr(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) {
      toast.error("Please fix the highlighted fields.");
      requestAnimationFrame(() =>
        bodyRef.current
          ?.querySelector('[role="alert"]')
          ?.parentElement?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          }),
      );
      return;
    }
    setLoading(true);
    try {
      const formData = new FormData();
      (Object.keys(EMPTY) as Key[]).forEach((k) =>
        formData.append(k, (fd[k] ?? "").trim()),
      );
      if (docFile) formData.append("document", docFile);
      if (logo) formData.append("profilePicture", logo);
      await onSubmit(formData);
    } catch (error) {
      console.error("Company verification submission failed:", error);
      toast.error("Failed to submit verification. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[3px]"
        onClick={close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="verify-title"
        className="relative z-10 flex w-full max-w-2xl max-h-full flex-col rounded-3xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-5 border-b border-slate-100">
          <div>
            <h2
              id="verify-title"
              className="text-lg font-black text-slate-800 tracking-tight"
            >
              {mode === "initial"
                ? "Verify your company"
                : "Edit verification details"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fields marked * are required
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <Ico.X />
          </button>
        </div>

        <div
          ref={bodyRef}
          className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {text("companyName", "Company name", {
              placeholder: "Acme Corp.",
              autoComplete: "organization",
            })}
            {text("regNumber", "Registration number", {
              placeholder: "REG-123456",
            })}
            {text("email", "Business email", {
              type: "email",
              placeholder: "contact@company.com",
              autoComplete: "email",
            })}
            {text("phone", "Phone number", {
              type: "tel",
              placeholder: "+91 98765 43210",
              autoComplete: "tel",
            })}
          </div>
          {area(
            "description",
            "Company description",
            "Briefly describe your company...",
            3,
          )}
          {text(
            "website",
            "Website",
            { type: "url", placeholder: "https://company.com" },
            false,
          )}

          <Field label="Search location" required={false}>
            <div className="[&_input]:!w-full [&_input]:!rounded-xl [&_input]:!border [&_input]:!border-solid [&_input]:!border-slate-200 [&_input]:!bg-white [&_input]:!px-3.5 [&_input]:!py-2.5 [&_input]:!text-sm [&_input]:!text-slate-700 [&_input]:placeholder-slate-400 [&_input]:!shadow-none [&_input]:!outline-none [&_input:hover]:!border-slate-300 [&_input:focus]:!border-emerald-400 [&_input:focus]:!ring-2 [&_input:focus]:!ring-emerald-400/40">
              <LocationInput
                value={locationSearch}
                onChange={setLocationSearch}
                onSelect={handleLocationSelect}
                placeholder="Search city, state or country..."
              />
            </div>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {text("country", "Country", { placeholder: "India" })}
            {text("state", "State", { placeholder: "Kerala" })}
            {text("city", "City", { placeholder: "Calicut" })}
            {text("zip", "ZIP / postal code", {
              placeholder: "673001",
              autoComplete: "postal-code",
            })}
          </div>
          {area("address", "Business address", "Building, street, area", 2)}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <Upload
              id="document"
              label="Registration document"
              hint="PDF, JPG or PNG, up to 10MB"
              types={["application/pdf", "image/jpeg", "image/png"]}
              maxMB={10}
              file={docFile}
              existingName={initialData?.document?.name}
              error={err.document}
              onPick={(f) => {
                setDocFile(f);
                clear("document");
              }}
            />
            <Upload
              id="logo"
              label="Company logo"
              hint="JPG or PNG, up to 5MB"
              types={["image/jpeg", "image/png"]}
              maxMB={5}
              file={logo}
              existing={initialData?.profilePicture}
              error={err.logo}
              onPick={(f) => {
                setLogo(f);
                clear("logo");
              }}
            />
          </div>
        </div>

        <div className="flex gap-3 px-5 sm:px-7 py-4 border-t border-slate-100">
          <button
            type="button"
            onClick={close}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-bold hover:from-emerald-600 hover:to-teal-600 disabled:opacity-70"
          >
            {loading && (
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            )}
            {loading
              ? "Submitting…"
              : mode === "edit"
                ? "Save changes"
                : "Submit verification"}
          </button>
        </div>
      </div>
    </div>
  );
}
