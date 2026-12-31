"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import PhoneVerificationForm from "@/components/phone-verification-form"
import { useToast } from "@/hooks/use-toast"
import LoadingScreen from "@/components/loading-screen"
import { apiFetch, API_ENDPOINTS, getToken } from "@/lib/api"

export default function PhoneVerificationPage() {
  const [isLoading, setIsLoading] = useState(true)
  const [needsVerification, setNeedsVerification] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const addBackendToCart = async (itemId: number, quantity = 1) => {
    if (!getToken()) throw new Error("Not authenticated")
    await apiFetch(
      `${API_ENDPOINTS.CART_ADD}?id=${encodeURIComponent(String(itemId))}&quantity=${encodeURIComponent(String(quantity))}`,
      { method: "GET", cache: "no-store" },
    )
  }

  const processPendingAdd = async (): Promise<boolean> => {
    try {
      const raw = sessionStorage.getItem("pendingAddToCart")
      if (!raw) return false
      const pending = JSON.parse(raw)
      if (!pending?.itemId || !pending?.canteenId) return false
      const token = getToken()
      if (!token) return false
      await addBackendToCart(Number(pending.itemId), 1)
      sessionStorage.removeItem("pendingAddToCart")
      router.push(`/canteen/${pending.canteenId}`)
      return true
    } catch (e) {
      console.error("complete-profile: processPendingAdd failed", e)
      return false
    }
  }

  useEffect(() => {
    const checkPhoneStatus = async () => {
      try {
        const token = getToken()
        if (!token) {
          // Not logged in, redirect to login
          console.log("No auth token found, redirecting to login")
          toast({
            title: "Authentication Required",
            description: "Please log in to continue.",
          })
          router.push("/login")
          return
        }
        
        console.log("Checking phone verification status...")
        
        const data = await apiFetch(API_ENDPOINTS.CHECK_PHONE_STATUS, {
          method: "POST",
          body: "",
        })
        console.log("Phone status response:", data)
        const code = typeof data?.code === "number" ? data.code : 0
        const isPhoneZero = Boolean(data?.data?.isPhoneZero)
        
        // If isPhoneZero is true, user needs to verify phone
        if (code === 1 && isPhoneZero) {
          console.log("Phone verification needed")
          setNeedsVerification(true)
        } else if (code === 1) {
          // Phone already verified, redirect to home
          console.log("Phone already verified, redirecting to home")
          toast({
            title: "Welcome back!",
            description: "Your account is already set up.",
          })
          // If user initiated an add-to-cart before login, finish it and go straight to the canteen
          const handled = await processPendingAdd()
          if (!handled) {
            const returnTo = searchParams?.get("returnTo") || "/"
            router.push(returnTo)
          }
        } else {
          throw new Error("Unexpected response from phone status check")
        }
      } catch (error: any) {
        console.error("Error checking phone status:", error)
        toast({
          title: "Error",
          description: error.message || "Something went wrong. Please try again.",
          variant: "destructive",
        })
        
        // For development purposes, still show the phone verification form
        // This allows testing the form even if the backend is unavailable
        if (process.env.NODE_ENV === "development") {
          console.log("DEV MODE: Showing verification form despite error")
          setNeedsVerification(true)
        } else {
          router.push("/login")
        }
      } finally {
        setIsLoading(false)
      }
    }
    
    checkPhoneStatus()
  }, [router, toast, searchParams])

  if (isLoading) {
    return <LoadingScreen />
  }

  if (needsVerification) {
    return <PhoneVerificationForm />
  }

  return null
}
