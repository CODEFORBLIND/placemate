"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  FileText, GraduationCap, XCircle, CheckCircle2, 
  RefreshCw, Upload, ExternalLink, Sparkles, AlertCircle, TrendingUp
} from "lucide-react";

export default function AIAssistantContent() {
  const router = useRouter();

  const [improvisorReport, setImprovisorReport] = useState<string | null>(null);
  const [isFetchingReport, setIsFetchingReport] = useState(true);
  
  const [isUploading, setIsUploading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [atsData, setAtsData] = useState<{
    score: number;
    suggestions: any[];
    strengths: any[];
    summary?: string;
    resources?: { title: string; type: string; url?: string }[];
  } | null>(null);
  
  const [lastAnalyzed, setLastAnalyzed] = useState<string | null>(null);
  const [lastAnalyzedTime, setLastAnalyzedTime] = useState<Date | null>(null);
  const [now, setNow] = useState(Date.now());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchLatestJob();
    const clockInterval = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stopPolling();
      clearInterval(clockInterval);
    };
  }, []);

  const stopPolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  const parseAndSetResult = (data: any) => {
    const res = data?.data?.job?.result || data?.data?.result;
    if (!res) return;
    
    setAtsData({
      score: res.atsScore || 0,
      suggestions: (res.documentSuggestions || []).slice(0, 5),
      strengths: (res.strengths || []).slice(0, 5),
      summary: res.summary || res.overallSummary || res.tutorSummary || "Your resume has been analyzed. Review your score and recommendations to improve.",
      resources: res.recommendedResources || res.resources || [] 
    });

    const timestamp = data?.data?.job?.completedAt || data?.data?.lastCompleted || data?.data?.job?.created_at;
    if (timestamp) {
      const completedDate = new Date(timestamp);
      setLastAnalyzedTime(completedDate);
      setLastAnalyzed(completedDate.toLocaleDateString('en-US', { 
        month: 'short', day: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      }));
    }
  };

  const fetchLatestJob = async () => {
    try {
      const res = await fetch("/api/agents/ats");
      if (res.ok) {
        const json = await res.json();
        const jobData = json.data?.job || json.data;
        if (jobData?.status === 'done') {
          parseAndSetResult(json);
        } else if (['queued', 'processing'].includes(jobData?.status)) {
          setIsPolling(true);
          startPolling(jobData?.id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch latest job", err);
    }
  };

  const fetchImprovisorReport = async () => {
    setIsFetchingReport(true);
    try {
      const res = await fetch("/api/agents/improvisor");
      if (res.ok) {
        const json = await res.json();
        setImprovisorReport(json.report);
      }
    } catch (err) {
      console.error("Failed to fetch improvisor report", err);
    } finally {
      setIsFetchingReport(false);
    }
  };

  // Update your useEffect to call it:
  useEffect(() => {
    fetchLatestJob();
    fetchImprovisorReport(); // <-- Add this line
    const clockInterval = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stopPolling();
      clearInterval(clockInterval);
    };
  }, []);

  const startPolling = (jobId: number) => {
    stopPolling();
    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/agents/ats?jobId=${jobId}`);
        const json = await res.json();
        const jobData = json.data?.job || json.data;
        
        if (jobData?.status === 'done') {
          stopPolling();
          setIsPolling(false);
          parseAndSetResult(json);
        } else if (jobData?.status === 'failed') {
          stopPolling();
          setIsPolling(false);
          setError("Analysis failed. Please try again.");
        }
      } catch (err) {
        stopPolling();
        setIsPolling(false);
        setError("Network error while checking status.");
      }
    }, 3000);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) { 
      setError("File must be under 5MB"); 
      return; 
    }
    if (file.type !== "application/pdf") { 
      setError("Please upload a valid PDF file"); 
      return; 
    }

    setError(null);
    setIsUploading(true);
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/agents/ats", { method: "POST", body: formData });
      const json = await res.json();
      setIsUploading(false);

      const jobData = json.data?.job || json.data;

      if (res.status === 200 && jobData?.status === 'done') {
        setError(null); 
        parseAndSetResult({ 
          data: { 
            job: jobData, 
            lastCompleted: jobData.completedAt || new Date().toISOString() 
          } 
        });
      } else if (res.status === 202 || (res.status === 200 && ['queued', 'processing'].includes(jobData?.status))) {
        setError(null);
        setIsPolling(true);
        startPolling(jobData?.id);
      } else {
        setError(json.error || json.message || "Upload failed");
      }
    } catch (err) {
      setIsUploading(false);
      setError("Upload failed due to a network error");
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const isLoading = isUploading || isPolling;
  const displayScore = atsData ? atsData.score : (isLoading ? 0 : 85); 
  const dashOffset = 264 - (264 * (displayScore / 100));

  const COOLDOWN_MS = 0;
  let isCooldownActive = false;
  let cooldownText = "";

  if (lastAnalyzedTime && !isLoading) {
    const timeSinceLastAnalysis = now - lastAnalyzedTime.getTime();
    if (timeSinceLastAnalysis < COOLDOWN_MS) {
      isCooldownActive = true;
      const msRemaining = COOLDOWN_MS - timeSinceLastAnalysis;
      
      const h = Math.floor(msRemaining / (1000 * 60 * 60));
      const m = Math.floor((msRemaining % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((msRemaining % (1000 * 60)) / 1000);
      
      cooldownText = `Wait ${h}h ${m}m ${s}s`;
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-7xl mx-auto animate-in fade-in duration-300">
      
      <input 
        type="file" 
        accept="application/pdf" 
        className="hidden" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
      />

      {/* CARD 1: ATS AGENT */}
      <Card className="bg-[#131720] border-[#232935] shadow-none flex flex-col">
        <CardHeader className="pb-4 pt-6 px-8">
          <div className="flex justify-between items-start">
            <div>
              <div className="w-8 h-8 rounded-lg bg-[#22D3EE]/10 flex items-center justify-center mb-4">
                <FileText className="h-4 w-4 text-[#22D3EE]" />
              </div>
              <CardTitle className="text-lg font-semibold text-[#E6E9EF]">Resume / ATS Score</CardTitle>
              <p className="text-[#22D3EE] text-xs font-medium mt-1">ATS Agent</p>
            </div>
            {error && (
              <Badge variant="outline" className="text-red-400 border-red-900/50 bg-red-900/10 text-xs px-2 py-1">
                <AlertCircle className="w-3 h-3 mr-1 inline" /> {error}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="px-8 pb-8 flex-1 flex flex-col">
          
          <div className="flex flex-col items-center justify-center py-8">
            <div className="relative w-40 h-40">
              <svg className={`w-full h-full transform -rotate-90 ${isLoading ? 'animate-spin text-[#232935]' : ''}`} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="transparent" stroke="#232935" strokeWidth="8" />
                {!isLoading && (
                  <circle 
                    cx="50" cy="50" r="42" fill="transparent" stroke="#22D3EE" strokeWidth="8" 
                    strokeDasharray="264" strokeDashoffset={dashOffset} 
                    className="transition-all duration-1000 ease-out" strokeLinecap="round" 
                  />
                )}
              </svg>
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                {isLoading ? (
                  <span className="text-sm font-medium text-[#22D3EE] animate-pulse">Analyzing...</span>
                ) : (
                  <>
                    <span className="text-4xl font-semibold text-[#E6E9EF] font-mono tracking-tighter">
                      {atsData ? atsData.score : '--'}%
                    </span>
                    <p className="text-[10px] text-[#8B93A7] uppercase tracking-wider mt-1">ATS Score</p>
                  </>
                )}
              </div>
            </div>
            {lastAnalyzed && !isLoading && (
              <p className="text-xs text-[#8B93A7] mt-4">Last analyzed: {lastAnalyzed}</p>
            )}
          </div>

          <div className={`space-y-3 mb-8 transition-opacity duration-300 ${isLoading ? 'opacity-30 grayscale' : 'opacity-100'}`}>
            {atsData ? (
              <>
                {atsData.suggestions.map((s, i) => (
                  <div key={`sugg-${i}`} className="flex items-start gap-3">
                    <XCircle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-[#E6E9EF]">{s.action || s.description}</span>
                  </div>
                ))}
                {atsData.strengths.map((s, i) => (
                  <div key={`str-${i}`} className="flex items-start gap-3">
                    <CheckCircle2 className="h-4 w-4 text-[#22D3EE] mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-[#8B93A7]">{s.title || s.description}</span>
                  </div>
                ))}
              </>
            ) : (
              <>
                <div className="flex items-start gap-3">
                  <XCircle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-[#E6E9EF]">Missing keywords: React, TypeScript</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-4 w-4 text-[#22D3EE] mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-[#8B93A7]">Contact info and links are complete</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-4 w-4 text-[#22D3EE] mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-[#8B93A7]">Consistent formatting and section headers</span>
                </div>
              </>
            )}
          </div>

          <div className="mt-auto grid grid-cols-2 gap-4">
            <Button 
              variant="outline" 
              disabled={isLoading || isCooldownActive}
              onClick={() => fileInputRef.current?.click()}
              className="border-[#232935] bg-transparent hover:bg-[#1B212C] text-[#E6E9EF] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin text-[#22D3EE]' : 'text-[#8B93A7]'}`} /> 
              {isLoading ? 'Processing...' : (isCooldownActive ? cooldownText : 'Re-analyze')}
            </Button>
            <Button 
              variant="outline" 
              disabled={isLoading || isCooldownActive}
              onClick={() => fileInputRef.current?.click()}
              className="border-[#232935] bg-transparent hover:bg-[#1B212C] text-[#E6E9EF] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload className="mr-2 h-4 w-4 text-[#8B93A7]" /> 
              {isCooldownActive ? 'Locked' : 'Upload New'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* CARD 2: TUTOR & IMPROVISOR AGENT */}
      <Card className="bg-[#131720] border-[#232935] shadow-none flex flex-col">
        <CardHeader className="pb-4 pt-6 px-8 flex flex-row items-start justify-between">
          <div>
            <div className="w-8 h-8 rounded-lg bg-[#22D3EE]/10 flex items-center justify-center mb-4">
              <GraduationCap className="h-4 w-4 text-[#22D3EE]" />
            </div>
            <CardTitle className="text-lg font-semibold text-[#E6E9EF]">Practice / Upskill</CardTitle>
            <p className="text-[#22D3EE] text-xs font-medium mt-1">Tutor Agent</p>
          </div>
          <Button 
            className="bg-[#22D3EE] hover:bg-[#22D3EE]/90 text-[#0B0E14] font-semibold h-9 px-4 text-xs mt-2"
            onClick={() => router.push('/pc-dashboard/practice')}
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Start Assessment
          </Button>
        </CardHeader>
        <CardContent className="px-8 pb-8 flex-1 flex flex-col">
          <div className="bg-[#22D3EE]/5 border border-[#22D3EE]/20 rounded-lg p-5 mb-8">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-[#22D3EE]" />
              <span className="text-xs font-semibold text-[#22D3EE] uppercase tracking-wider">Agent Summary</span>
            </div>
            <p className="text-sm text-[#E6E9EF] leading-relaxed">
              {atsData?.summary || "Upload your resume to generate a personalized AI analysis of your fundamentals and next steps."}
            </p>
          </div>
          
          <h3 className="text-sm font-medium text-[#E6E9EF] mb-4">Recommended resources</h3>
          <div className="space-y-1 mb-8">
            {(atsData?.resources?.length ? atsData.resources : [
              { title: "System Design Fundamentals", type: "Course" },
              { title: "Advanced React Patterns", type: "Article" }
            ]).map((resource, idx) => (
              <div 
                key={`resource-${idx}`} 
                className="flex items-center justify-between border border-[#232935] rounded-md p-4 bg-[#0B0E14]/50 hover:bg-[#1B212C]/50 transition-colors cursor-pointer group"
                onClick={() => {
                  if (resource.url) {
                    window.open(resource.url, '_blank');
                    return;
                  }
                  
                  const query = encodeURIComponent(`${resource.title}`);
                  const isVideoOrCourse = resource.type.toLowerCase().includes('course') || resource.type.toLowerCase().includes('video');
                  
                  if (isVideoOrCourse) {
                    window.open(`https://www.youtube.com/results?search_query=${query}+tutorial`, '_blank');
                  } else {
                    window.open(`https://duckduckgo.com/?q=!ducky+${query}+official+documentation`, '_blank');
                  }
                }}
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm text-[#E6E9EF] font-medium group-hover:text-[#22D3EE] transition-colors">
                    {resource.title}
                  </span>
                  <Badge variant="secondary" className="bg-[#131720] text-[#8B93A7] border-[#232935] text-[10px] font-normal px-2 py-0">
                    {resource.type}
                  </Badge>
                </div>
                <ExternalLink className="h-4 w-4 text-[#8B93A7] group-hover:text-[#22D3EE] transition-colors" />
              </div>
            ))}
          </div>

          {/* Dynamic Improvisor Agent Box */}
          <div className="mt-auto pt-2">
            <div className={`border rounded-lg p-5 transition-colors duration-500 ${improvisorReport ? 'bg-[#22D3EE]/5 border-[#22D3EE]/30' : 'bg-[#8B93A7]/5 border-[#8B93A7]/20'}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className={`h-4 w-4 ${improvisorReport ? 'text-[#22D3EE]' : 'text-[#8B93A7]'}`} />
                  <span className={`text-xs font-semibold uppercase tracking-wider ${improvisorReport ? 'text-[#22D3EE]' : 'text-[#8B93A7]'}`}>
                    Improvisor Report
                  </span>
                </div>
                {isFetchingReport && (
                  <RefreshCw className="h-3 w-3 text-[#8B93A7] animate-spin" />
                )}
              </div>
              
              <p className={`text-sm leading-relaxed ${improvisorReport ? 'text-[#E6E9EF]' : 'text-[#8B93A7]'}`}>
                {improvisorReport 
                  ? improvisorReport 
                  : "Take your first AI practice assessment to unlock a detailed report analyzing your skill trajectory over time."}
              </p>
            </div>
          </div>

        </CardContent>
      </Card>
    </div>
  );
}