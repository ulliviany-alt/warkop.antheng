import { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Maaf, aplikasi mengalami kendala sementara.';
      if (this.state.message.includes('permission')) {
        friendly = 'Akses data dibatasi. Pastikan Anda sudah masuk menggunakan akun kasir yang terverifikasi.';
      } else if (this.state.message.includes('Quota')) {
        friendly = 'Kuota database harian sedang penuh. Silakan coba kembali setelah kuota direset.';
      }
      return (
        <div className="min-h-screen bg-[#F8F8F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E5E0] rounded-xl p-8 text-center">
            <h2 className="font-display text-2xl font-bold text-[#171717] mb-2">
              Terjadi Kendala
            </h2>
            <p className="text-sm text-[#57534E] mb-6 leading-relaxed">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-lg hover:bg-[#292524] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
