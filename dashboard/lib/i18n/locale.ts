// The locale used by number and date formatting. Set by the language provider before the pages render.
let tag = "en-US";
export const setLocaleTag = (t: string) => {
  tag = t;
};
export const getLocaleTag = () => tag;
