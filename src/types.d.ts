declare module 'opencc-js' {
  const OpenCC: {
    Converter(opts: { from: string; to: string }): (text: string) => string;
  };
  export default OpenCC;
}